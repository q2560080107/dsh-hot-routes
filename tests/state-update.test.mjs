/**
 * 状态位置 / 迁移 / 在线更新检查测试：S1-S2、U1-U3。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { defaultStateFile, migrateLegacyState } from '../lib/state.js'
import { compareVersions, checkLatestVersion } from '../lib/update-check.js'

function tempDir() {
  return mkdtempSync(join(tmpdir(), 'arhr-state-'))
}

/** S1：默认状态位置优先取环境变量，其次用户目录。 */
export async function S1() {
  const dir = tempDir()
  const previous = process.env.DSH_HOT_ROUTES_STATE_DIR
  try {
    process.env.DSH_HOT_ROUTES_STATE_DIR = dir
    assert.equal(defaultStateFile('C:/pkg'), join(dir, 'dsh-hot-routes.json'))
    delete process.env.DSH_HOT_ROUTES_STATE_DIR
    const fallback = defaultStateFile('C:/pkg')
    assert.equal(fallback.includes(join('.dsh', 'hot-routes', 'state.json')), true)
  } finally {
    if (previous === undefined) delete process.env.DSH_HOT_ROUTES_STATE_DIR
    else process.env.DSH_HOT_ROUTES_STATE_DIR = previous
    rmSync(dir, { recursive: true, force: true })
  }
}

/** S2：旧包内状态迁移到新位置；目标已存在时不覆盖；同路径不迁移。 */
export async function S2() {
  const dir = tempDir()
  try {
    const legacy = join(dir, 'pkg', 'state', 'dsh-hot-routes.json')
    const target = join(dir, 'new', 'state.json')
    writeFileSync(join(dir, 'legacy.tmp'), '{}')
    const { mkdirSync } = await import('node:fs')
    mkdirSync(join(dir, 'pkg', 'state'), { recursive: true })
    writeFileSync(legacy, '{"catalogVersion":7}', 'utf8')
    assert.equal(migrateLegacyState(legacy, target), true)
    assert.equal(existsSync(target), true)
    assert.equal(existsSync(legacy), true) // 保留旧文件，便于回滚
    assert.equal(migrateLegacyState(legacy, target), false) // 目标已存在 → 不覆盖
    assert.equal(migrateLegacyState(target, target), false) // 同路径 → 不动
    assert.equal(migrateLegacyState(join(dir, 'missing.json'), join(dir, 'x.json')), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** U1：版本比较。 */
export async function U1() {
  assert.equal(compareVersions('1.0.4', '1.0.4'), 0)
  assert.equal(compareVersions('1.0.4', '1.1.0'), -1)
  assert.equal(compareVersions('1.2.0', '1.1.9'), 1)
  assert.equal(compareVersions('v1.0.0', '1.0.0'), 0)
  assert.equal(compareVersions('1.0', '1.0.0'), 0)
  assert.equal(compareVersions('bad', '0.0.1'), -1)
}

/** U2：在线更新检查（注入 fetch，不访问网络）。 */
export async function U2() {
  const newer = async () => ({ json: async () => ({ version: '9.9.9' }) })
  const same = async () => ({ json: async () => ({ version: '1.1.0' }) })
  const broken = async () => ({ json: async () => ({}) })
  assert.deepEqual(await checkLatestVersion({ currentVersion: '1.1.0', fetchImpl: newer }),
    { latestVersion: '9.9.9', updateAvailable: true })
  assert.deepEqual(await checkLatestVersion({ currentVersion: '1.1.0', fetchImpl: same }),
    { latestVersion: '1.1.0', updateAvailable: false })
  await assert.rejects(() => checkLatestVersion({ currentVersion: '1.1.0', fetchImpl: broken }))
  await assert.rejects(() => checkLatestVersion({ currentVersion: '1.1.0', fetchImpl: null }))
}

/** U3：请求 URL 形状（包名 + /latest）。 */
export async function U3() {
  let seen = ''
  const fetchImpl = async (url) => { seen = String(url); return { json: async () => ({ version: '1.0.0' }) } }
  await checkLatestVersion({ currentVersion: '1.0.0', fetchImpl, registryBase: 'https://registry.npmjs.org/' })
  assert.equal(seen, 'https://registry.npmjs.org/dsh-hot-routes/latest')
}

const scenarios = { S1, S2, U1, U2, U3 }
for (const [name, fn] of Object.entries(scenarios)) {
  test('运行状态/更新场景 ' + name, fn)
}
