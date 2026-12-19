// Plays every level with its reference solution on 8 random versions, and checks the broken starters fail.
// Run: node scripts/test-levels.mjs
import { levels } from '../src/levels/index.js'
import { runCode } from '../src/engine/world.js'
import solutions from './solutions.js'

let failed = 0
for (const level of levels) {
  const code = solutions[level.id]
  if (!code) { console.log(`${level.id} ${level.name}: no solution`); failed++; continue }
  for (let seed = 1; seed <= 8; seed++) {
    let r
    try { r = runCode(level, code, seed * 7919) } catch (e) { r = { won: false, message: 'crashed: ' + e.message, logs: [] } }
    if (!r.won) { console.log(`${level.id} ${level.name} (seed ${seed}): ${r.message}`, r.logs.slice(-3)); failed++; break }
  }
  // A starter program should not already win (debugging levels ship broken code)
  if (level.starter && level.starter.trim() && runCode(level, level.starter, 1).won) { console.log(`${level.id}: the starter code already wins`); failed++ }
}
console.log(failed ? `${failed} problem(s)` : `all ${levels.length} levels pass`)
process.exit(failed ? 1 : 0)
