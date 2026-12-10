/**
 * 路由解析（resolve_subagent_route）测试：R1-R6。
 * 覆盖显示名误判（[GPT]/[GG] 前缀）、provider/model、无匹配兜底与工具注册。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeRouteId, resolveRoutes, formatResolution } from '../lib/route-resolver.js'
import { registerResolverTool, RESOLVER_TOOL_NAME } from '../lib/resolver-tool.js'

const ROUTES = [
  { provider: 'bd', model: '[GPT]-gpt-6.2-astra' },
  { provider: 'bd', model: '[GG]-gemini-4-neon' },
  { provider: 'bd', model: '[gm]-kimi-k3-1-pro' },
  { provider: 'cc', model: 'claude-opus-5-5' },
  { provider: 'deepseek-account', model: 'deepseek-flash' },
]

/** R1：精确模型 id 优先命中。 */
export async function R1() {
  const hits = resolveRoutes(ROUTES, '[GPT]-gpt-6.2-astra')
  assert.equal(hits.length >= 1, true)
  assert.equal(hits[0].provider, 'bd')
  assert.equal(hits[0].model, '[GPT]-gpt-6.2-astra')
  assert.equal(hits[0].score, 1000)
}

/** R2：显示名方括号前缀被误当 provider 时，仍能解析到真实路由。 */
export async function R2() {
  for (const query of ['GPT', 'gpt-6.2-astra', 'gpt 6.2 astra']) {
    const hits = resolveRoutes(ROUTES, query)
    assert.equal(hits.length >= 1, true, 'query=' + query)
    assert.equal(hits[0].model, '[GPT]-gpt-6.2-astra', 'query=' + query)
    assert.equal(hits[0].provider, 'bd', 'query=' + query)
  }
  // 错误组合 "GPT/gpt-6.2-astra" 不应被当成合法精确路由
  const wrong = resolveRoutes(ROUTES, 'GPT/gpt-6.2-astra')
  assert.equal(wrong.some(hit => hit.provider === 'GPT'), false)
}

/** R3：只给 provider id 时返回该 provider 下全部模型。 */
export async function R3() {
  const hits = resolveRoutes(ROUTES, 'bd', 20)
  assert.equal(hits.length, 3)
  assert.equal(hits.every(hit => hit.provider === 'bd'), true)
  assert.equal(hits[0].score, 900)
}

/** R4：形如 provider/model 的精确查询。 */
export async function R4() {
  const hits = resolveRoutes(ROUTES, 'cc/claude-opus-5-5')
  assert.equal(hits.length, 1)
  assert.equal(hits[0].provider, 'cc')
  assert.equal(hits[0].model, 'claude-opus-5-5')
  assert.equal(hits[0].score, 1000)
}

/** R5：无匹配时列出全部允许路由并提示精确 provider。 */
export async function R5() {
  const text = formatResolution(ROUTES, 'zzz-not-a-model')
  assert.equal(text.includes('没有匹配'), true)
  assert.equal(text.includes('bd/[GPT]-gpt-6.2-astra'), true)
  // 空路由表时给出保存设置的指引
  const empty = formatResolution([], 'anything')
  assert.equal(empty.includes('设置'), true)
}

/** R6：工具注册——参数/输出规格正确，execute 走解析；tools 缺失时安全跳过。 */
export async function R6() {
  const registered = []
  const fakeCtx = { get: (name) => name === 'tools' ? { register: (definition) => { registered.push(definition); return () => { registered.pop() } } } : undefined }
  const dispose = registerResolverTool(fakeCtx, () => ROUTES)
  assert.equal(typeof dispose, 'function')
  assert.equal(registered.length, 1)
  const definition = registered[0]
  assert.equal(definition.name, RESOLVER_TOOL_NAME)
  assert.equal(definition.parameters.type, 'object')
  assert.deepEqual(definition.parameters.required, ['query'])
  assert.equal(definition.output.schema.type, 'string')
  const rendered = definition.output.render({ query: 'GPT' }, 'hello')
  assert.deepEqual(rendered, [{ type: 'text', text: 'hello' }])
  const text = await definition.execute({ query: 'GPT', limit: 3 })
  assert.equal(text.includes('bd'), true)
  assert.equal(text.includes('[GPT]-gpt-6.2-astra'), true)
  // tools 服务不可用 → 返回 null，不抛错
  assert.equal(registerResolverTool({ get: () => undefined }, () => ROUTES), null)

  // 归一化工具函数
  assert.equal(normalizeRouteId('[GPT]-gpt-6.2-astra'), 'gptgpt62astra')
}

const scenarios = { R1, R2, R3, R4, R5, R6 }
for (const [name, fn] of Object.entries(scenarios)) {
  test('运行解析场景 ' + name, fn)
}
