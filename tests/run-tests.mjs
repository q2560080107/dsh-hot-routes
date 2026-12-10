/** 进程内测试运行器：依次执行全部场景并报告结果。 */
const hot = await import('./hot-refresher.test.mjs')
const resolver = await import('./route-resolver.test.mjs')
const stateUpdate = await import('./state-update.test.mjs')

let pass = 0, fail = 0
const groups = [
  [hot, ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10']],
  [resolver, ['R1', 'R2', 'R3', 'R4', 'R5', 'R6']],
  [stateUpdate, ['S1', 'S2', 'U1', 'U2', 'U3']],
]
for (const [mod, names] of groups) {
  for (const name of names) {
    const fn = mod[name]
    if (typeof fn !== 'function') { console.log('SKIP ' + name); continue }
    try { await fn(); console.log('PASS ' + name); pass += 1 }
    catch (error) { console.log('FAIL ' + name + ': ' + (error && error.stack ? error.stack.split('\n').slice(0, 6).join(' | ') : String(error))); fail += 1 }
  }
}
console.log('\n=== 结果: ' + pass + ' passed, ' + fail + ' failed ===')
if (fail > 0) process.exitCode = 1
