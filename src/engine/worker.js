// Runs the player's code off the main thread, so an endless loop can be stopped by terminating the worker.
import { levels } from '../levels/index.js'
import { runCode } from './world.js'

// Levels with random maps or data are also checked on other versions, so hardcoded answers fail
const isRandom = level => typeof level.map === 'function' || typeof level.data === 'function'

onmessage = ({ data: { id, code, seed } }) => {
  const level = levels.find(l => l.id === id)
  let result
  try {
    result = runCode(level, code, seed)
    if (result.won && isRandom(level)) {
      for (const other of [seed + 1013, seed + 7919]) {
        const r = runCode(level, code, other)
        if (!r.won) {
          result.won = false
          result.message = `It worked on this map, but failed on another random version: ${r.message} Read data and the map instead of hardcoding values.`
          break
        }
      }
    }
  } catch (e) {
    result = { won: false, error: String(e.message || e), message: String(e.message || e), actions: [], logs: [] }
  }
  postMessage(result)
}
