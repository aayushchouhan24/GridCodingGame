// Map builders and code checks shared by the level files.
import { DIRS } from '../engine/world.js'

/**
 * Draws a path on water. moves: [['right', 3], ['down', 2], ...]. Start is P, the end is F.
 * opts.items: { pathIndex: char } puts coins, keys... on path cells (negative index counts from the end).
 * opts.traps: a trap just past the end of each straight part, so walking too far fails.
 * opts.fill: the char for everything off the path.
 */
export function carve(moves, opts = {}) {
  let x = 0, y = 0
  const cells = [[0, 0]], ends = []
  for (const [d, n] of moves) {
    const [dx, dy] = DIRS[d]
    for (let i = 0; i < n; i++) { x += dx; y += dy; cells.push([x, y]) }
    ends.push([x + dx, y + dy])
  }
  const on = new Set(cells.map(c => c.join()))
  const extra = opts.traps ? ends.filter(c => !on.has(c.join())) : []
  const all = [...cells, ...extra]
  const minX = Math.min(...all.map(c => c[0])), minY = Math.min(...all.map(c => c[1]))
  const w = Math.max(...all.map(c => c[0])) - minX + 1, h = Math.max(...all.map(c => c[1])) - minY + 1
  const g = Array.from({ length: h }, () => Array(w).fill(opts.fill || '#'))
  const put = ([cx, cy], c) => { g[cy - minY][cx - minX] = c }
  cells.forEach(c => put(c, '.'))
  extra.forEach(c => put(c, 'T'))
  for (const [i, c] of Object.entries(opts.items || {})) put(cells.at(+i), c)
  put(cells[0], 'P')
  put(cells.at(-1), 'F')
  return g.map(r => r.join(''))
}

/** A random perfect maze of cw x ch rooms with walls 2 tiles thick (so it draws as dungeon walls); P top left, F bottom right. */
export function maze(rng, cw, ch) {
  const S = 3, w = (cw - 1) * S + 1, h = (ch - 1) * S + 1
  const g = Array.from({ length: h }, () => Array(w).fill('#'))
  const seen = new Set(['0,0'])
  const stack = [[0, 0]]
  g[0][0] = '.'
  while (stack.length) {
    const [x, y] = stack.at(-1)
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy, dx, dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen.has(`${nx},${ny}`))
    if (!next.length) { stack.pop(); continue }
    const [nx, ny, dx, dy] = rng.pick(next)
    for (let i = 1; i <= S; i++) g[y * S + dy * i][x * S + dx * i] = '.'
    seen.add(`${nx},${ny}`)
    stack.push([nx, ny])
  }
  g[0][0] = 'P'
  g[h - 1][w - 1] = 'F'
  return g.map(r => r.join(''))
}

/** Puts chars on random cells that hold `on` (default grass), skipping the ones in `avoid` ("x,y"). */
export function scatter(rows, rng, char, count, on = '.', avoid = []) {
  const g = rows.map(r => [...r])
  const free = []
  g.forEach((r, y) => r.forEach((c, x) => { if (c === on && !avoid.includes(`${x},${y}`)) free.push([x, y]) }))
  rng.shuffle(free).slice(0, count).forEach(([x, y]) => { g[y][x] = char })
  return g.map(r => r.join(''))
}

/** Shortest path on a map (rows), avoiding blocked chars. Returns the list of [x, y] from a to b, or null. */
export function shortest(rows, a, b, blocked = '#RDGT') {
  const key = (x, y) => `${x},${y}`, prev = new Map([[key(...a), null]]), q = [a]
  while (q.length) {
    const [x, y] = q.shift()
    if (x === b[0] && y === b[1]) break
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = x + dx, ny = y + dy, c = rows[ny]?.[nx]
      if (c === undefined || blocked.includes(c) || prev.has(key(nx, ny))) continue
      prev.set(key(nx, ny), [x, y]); q.push([nx, ny])
    }
  }
  if (!prev.has(key(...b))) return null
  const path = []
  for (let c = b; c; c = prev.get(key(...c))) path.unshift(c)
  return path
}

export const find = (rows, ch) => { for (let y = 0; y < rows.length; y++) { const x = rows[y].indexOf(ch); if (x >= 0) return [x, y] } return null }

// Code requirements: [regex, message shown when the code does not match]
export const VAR = [/\b(let|const)\s+[A-Za-z_$[{]/, 'Use a variable: let or const.']
export const IF = [/\bif\s*\(/, 'Use an if statement.']
export const LOOP = [/\b(for|while)\s*\(/, 'Use a loop: for or while.']
export const FUNC = [/\bfunction\s+\w+|=>/, 'Write a function.']
export const ARRAY = [/\[/, 'Use an array.']
// Forbidden: [regex, message shown when the code matches]
export const NO_NUMBER_MOVES = [/\b(right|left|up|down)\(\s*\d/, 'Do not put a number in the moves: the data changes every run. Use your variables.']
export const NO_SORT = [/\.sort\s*\(/, 'Write the sorting yourself: .sort() is not allowed here.']

/** True when some named function calls itself. */
export function isRecursive(code) {
  const names = [...code.matchAll(/function\s+(\w+)|(?:const|let)\s+(\w+)\s*=\s*(?:\([^)]*\)|\w+)\s*=>/g)].map(m => m[1] || m[2])
  return names.some(n => {
    const decl = new RegExp(`function\\s+${n}\\s*\\(`).test(code) ? 1 : 0
    return (code.match(new RegExp(`\\b${n}\\s*\\(`, 'g')) || []).length - decl >= 2
  })
}
export const RECURSION = [{ test: isRecursive }, 'Solve it with a recursive function: a function that calls itself.']

export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
