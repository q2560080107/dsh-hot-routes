/** 在线更新检查（纯函数 + 可注入 fetch，便于测试）。 */

/**
 * 比较两个语义化版本号（只比较数字段）。
 * @param {string} a 版本 A
 * @param {string} b 版本 B
 * @returns {number} a<b 返回 -1，相等 0，a>b 返回 1
 */
export function compareVersions(a, b) {
  const parse = (value) => String(value ?? '')
    .replace(/^v/i, '')
    .split(/[.+-]/)
    .map(part => Number.parseInt(part, 10))
    .map(num => (Number.isFinite(num) && num >= 0 ? num : 0))
  const left = parse(a)
  const right = parse(b)
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    const l = left[index] ?? 0
    const r = right[index] ?? 0
    if (l < r) return -1
    if (l > r) return 1
  }
  return 0
}

/**
 * 查询 npm registry 的最新版本并判断是否需要更新。
 * @param {{ currentVersion: string, packageName?: string, registryBase?: string,
 *   timeoutMs?: number, fetchImpl?: typeof fetch }} options 选项
 * @returns {Promise<{ latestVersion: string, updateAvailable: boolean }>}
 */
export async function checkLatestVersion(options) {
  const {
    currentVersion,
    packageName = 'dsh-hot-routes',
    registryBase = 'https://registry.npmjs.org',
    timeoutMs = 5000,
    fetchImpl = globalThis.fetch,
  } = options ?? {}
  if (typeof fetchImpl !== 'function') throw new Error('fetch is unavailable')
  const controller = typeof AbortController === 'function' ? new AbortController() : undefined
  const timer = controller === undefined ? undefined : setTimeout(() => controller.abort(), Math.max(250, Number(timeoutMs) || 5000))
  try {
    const response = await fetchImpl(registryBase.replace(/\/$/, '') + '/' + encodeURIComponent(packageName) + '/latest', {
      signal: controller?.signal,
      headers: { accept: 'application/json' },
    })
    if (!response || typeof response.json !== 'function') throw new Error('invalid registry response')
    const data = await response.json()
    const latestVersion = typeof data?.version === 'string' ? data.version : ''
    if (latestVersion.length === 0) throw new Error('registry response has no version')
    return { latestVersion, updateAvailable: compareVersions(currentVersion, latestVersion) < 0 }
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

export default { compareVersions, checkLatestVersion }
