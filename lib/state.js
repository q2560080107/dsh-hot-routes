/** catalogVersion / sessionRouteVersion / stale 标记的持久化（JSON 文件）。 */
import { copyFileSync, mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'

/**
 * 解析状态文件的默认位置。
 *
 * 旧实现把状态写在插件包目录内（`<pkg>/state/*.json`）；npm 更新会重建包目录，
 * 导致 catalogVersion 归零。现在优先写到跨更新稳定的位置：
 *   1) 环境变量 DSH_HOT_ROUTES_STATE_DIR
 *   2) 用户目录 ~/.dsh/hot-routes/state.json
 *   3) 兜底：插件包目录 state/dsh-hot-routes.json
 * @param {string} moduleRoot 插件包根目录
 * @returns {string} 状态文件绝对路径
 */
export function defaultStateFile(moduleRoot) {
  const envDir = process.env && typeof process.env.DSH_HOT_ROUTES_STATE_DIR === 'string'
    ? process.env.DSH_HOT_ROUTES_STATE_DIR.trim()
    : ''
  if (envDir.length > 0) return join(envDir, 'dsh-hot-routes.json')
  try {
    const home = homedir()
    if (typeof home === 'string' && home.length > 0) return join(home, '.dsh', 'hot-routes', 'state.json')
  } catch { /* 继续兜底 */ }
  return join(moduleRoot, 'state', 'dsh-hot-routes.json')
}

/**
 * 把旧位置（包目录内）的状态迁移到新位置；新文件已存在时不动。
 * @param {string} legacyFile 旧状态文件
 * @param {string} targetFile 新状态文件
 * @returns {boolean} 是否发生迁移
 */
export function migrateLegacyState(legacyFile, targetFile) {
  try {
    if (targetFile === legacyFile) return false
    if (!existsSync(legacyFile) || existsSync(targetFile)) return false
    mkdirSync(dirname(targetFile), { recursive: true })
    copyFileSync(legacyFile, targetFile)
    return true
  } catch {
    return false
  }
}

const EMPTY = {
  catalogVersion: 0,
  sessionRouteVersions: {},
  stale: false,
  lastError: null,
  lastFailedAt: null,
  lastSuccessAt: null,
  routesSnapshot: null,
  pluginVersion: null,
  latestVersion: null,
  updateAvailable: false,
  lastUpdateCheckAt: null,
}

export function loadState(file) {
  try {
    const raw = readFileSync(file, 'utf8')
    const parsed = JSON.parse(raw)
    return {
      catalogVersion: Number.isSafeInteger(parsed.catalogVersion) && parsed.catalogVersion >= 0 ? parsed.catalogVersion : 0,
      sessionRouteVersions: parsed.sessionRouteVersions && typeof parsed.sessionRouteVersions === 'object'
        ? parsed.sessionRouteVersions
        : {},
      stale: parsed.stale === true,
      lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null,
      lastFailedAt: typeof parsed.lastFailedAt === 'number' ? parsed.lastFailedAt : null,
      lastSuccessAt: typeof parsed.lastSuccessAt === 'number' ? parsed.lastSuccessAt : null,
      routesSnapshot: parsed.routesSnapshot ?? null,
      pluginVersion: typeof parsed.pluginVersion === 'string' ? parsed.pluginVersion : null,
      latestVersion: typeof parsed.latestVersion === 'string' ? parsed.latestVersion : null,
      updateAvailable: parsed.updateAvailable === true,
      lastUpdateCheckAt: typeof parsed.lastUpdateCheckAt === 'number' ? parsed.lastUpdateCheckAt : null,
    }
  } catch {
    return { ...EMPTY, sessionRouteVersions: {} }
  }
}

export function saveState(file, state) {
  mkdirSync(dirname(file), { recursive: true })
  const temp = file + '.tmp'
  writeFileSync(temp, JSON.stringify({
    catalogVersion: state.catalogVersion,
    sessionRouteVersions: state.sessionRouteVersions,
    stale: state.stale,
    lastError: state.lastError,
    lastFailedAt: state.lastFailedAt,
    lastSuccessAt: state.lastSuccessAt,
    routesSnapshot: state.routesSnapshot,
    pluginVersion: state.pluginVersion,
    latestVersion: state.latestVersion ?? null,
    updateAvailable: state.updateAvailable === true,
    lastUpdateCheckAt: state.lastUpdateCheckAt ?? null,
  }, null, 2) + '\n', 'utf8')
  renameSync(temp, file)
}

export { EMPTY }
