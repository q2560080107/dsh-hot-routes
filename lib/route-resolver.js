/**
 * 路由解析（纯函数，可独立测试）。
 *
 * 背景：`list_subagent_models` 输出的模型 id 常带显示名前缀（如 `[GPT]-gpt-6.2-astra`），
 * 模型很容易把方括号里的 `GPT` 当成 provider id，从而构造出
 * `{ provider: "GPT", model: "gpt-6.2-astra" }` 这类不存在的路由，被框架的
 * Session 授权校验拒绝（LLM provider "GPT" is not allowed for this Session）。
 *
 * 本模块把“用户/模型给出的模糊描述”解析成会话允许列表里的精确 (provider, model) 对。
 */

/** 归一化：仅保留小写字母与数字，丢弃括号、分隔符、空格等。 */
export function normalizeRouteId(value) {
  if (typeof value !== 'string') return ''
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

/** 拆分查询里的词元（按非字母数字切分，丢弃空串与单字符噪声）。 */
function tokensOf(value) {
  if (typeof value !== 'string') return []
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(token => token.length >= 2)
}

/**
 * 在允许列表中解析一条或多条候选路由。
 * @param {ReadonlyArray<{provider: string, model: string}>} routes 会话允许路由
 * @param {string} query 用户/模型给出的描述（可含 provider、显示名、模型 id 片段）
 * @param {number} [limit] 最多返回条数
 * @returns {{provider: string, model: string, score: number, reason: string}[]}
 */
export function resolveRoutes(routes, query, limit = 5) {
  const list = Array.isArray(routes) ? routes.filter(route => route
    && typeof route.provider === 'string' && route.provider.length > 0
    && typeof route.model === 'string' && route.model.length > 0) : []
  const trimmed = typeof query === 'string' ? query.trim() : ''
  const max = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 20) : 5
  if (list.length === 0 || trimmed.length === 0) return []

  const matched = new Map()
  const push = (route, score, reason) => {
    const key = route.provider + '\u0000' + route.model
    const previous = matched.get(key)
    if (previous === undefined || score > previous.score) {
      matched.set(key, { provider: route.provider, model: route.model, score, reason })
    }
  }

  // 1) 形如 "provider/model"：优先按精确路由解析
  if (trimmed.includes('/')) {
    const slash = trimmed.indexOf('/')
    const providerPart = trimmed.slice(0, slash).trim()
    const modelPart = trimmed.slice(slash + 1).trim()
    const gotProvider = normalizeRouteId(providerPart)
    const gotModel = normalizeRouteId(modelPart)
    for (const route of list) {
      if (normalizeRouteId(route.provider) === gotProvider && normalizeRouteId(route.model) === gotModel) {
        push(route, 1000, '精确 provider/model')
      }
    }
  }

  const q = normalizeRouteId(trimmed)
  const tokens = tokensOf(trimmed)
  if (q.length > 0) {
    for (const route of list) {
      const modelId = normalizeRouteId(route.model)
      const providerId = normalizeRouteId(route.provider)
      if (modelId === q) push(route, 1000, '精确模型 id')
      else if (providerId === q) push(route, 900, '精确 provider（该 provider 下的模型）')
      else if (modelId.includes(q)) {
        push(route, 500 + Math.max(0, 50 - (modelId.length - q.length)), '模型 id 包含查询')
      } else if (q.includes(modelId)) {
        push(route, 400, '查询包含模型 id')
      } else if (tokens.length > 1 && tokens.every(token => modelId.includes(token) || providerId.includes(token))) {
        push(route, 300 + tokens.length, '分词全部命中')
      }
    }
  }

  // 2) 没有任何命中时，按 token 交集做一个兜底排序
  if (matched.size === 0 && tokens.length > 0) {
    for (const route of list) {
      const haystack = normalizeRouteId(route.provider) + '|' + normalizeRouteId(route.model)
      const hits = tokens.filter(token => haystack.includes(token)).length
      if (hits > 0) push(route, 100 * hits, '部分分词命中')
    }
  }

  return [...matched.values()].sort((a, b) => b.score - a.score || a.provider.localeCompare(b.provider) || a.model.localeCompare(b.model)).slice(0, max)
}

/**
 * 渲染解析结果为模型可读文本。
 * @param {ReadonlyArray<{provider: string, model: string}>} routes 会话允许路由
 * @param {string} query 查询
 * @param {number} [limit] 最多展示条数
 * @returns {string}
 */
export function formatResolution(routes, query, limit = 5) {
  const list = Array.isArray(routes) ? routes : []
  const q = typeof query === 'string' ? query.trim() : ''
  if (list.length === 0) {
    return '当前没有已保存的子智能体路由。请先在「设置 → 子智能体」中勾选模型并保存（dsh-hot-routes 会立即把新路由应用到运行中的会话），然后再解析。'
  }
  const matches = resolveRoutes(list, q, limit)
  if (matches.length === 0) {
    const all = list.map(route => route.provider + '/' + route.model).join('\n')
    return '没有匹配 "' + q + '" 的路由。当前允许的路由：\n' + all + '\n\n请使用上面任意一条的精确 provider 与 model。'
  }
  const total = list.length
  const exact = matches.length === 1
  const header = exact
    ? '解析到 1 条路由（共 ' + total + ' 条已保存）：'
    : '解析到 ' + matches.length + ' 条候选（共 ' + total + ' 条已保存），请按需选择更精确的一条：'
  const rows = matches.map((item, index) => {
    const line = (index + 1) + '. provider: "' + item.provider + '"  model: "' + item.model + '"  （' + item.reason + '）'
    return line
  }).join('\n')
  const usage = exact
    ? '\n\n用法：subagent({ provider: "' + matches[0].provider + '", model: "' + matches[0].model + '" })'
    : '\n\n用法：subagent({ provider: "<上面某个 provider>", model: "<对应 model>" })'
  return header + '\n' + rows + usage
    + '\n\n注意：provider 必须是上面列出的 id，不要从模型显示名的方括号前缀（如 [GPT]）推断 provider。'
}

export default { normalizeRouteId, resolveRoutes, formatResolution }
