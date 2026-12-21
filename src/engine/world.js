// The game model. The player's JavaScript runs against it, every change is recorded as an action,
// and the Phaser scene replays those actions. The same code runs in the browser (in a worker) and in Node tests.

export const SIZE = 20
export const DIRS = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }
const NAMES = {
  '#': 'water', R: 'rock', '.': 'grass', F: 'flag', C: 'coin', K: 'key', D: 'door',
  G: 'gate', S: 'switch', T: 'trap', E: 'energy', L: 'light',
}
const MAX_ACTIONS = 5000

// Traffic lights: green for 2 ticks, red for 2, shifted by column
export const lightGreen = (x, t) => (t + x) % 4 < 2

export function createRng(seed) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const rng = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: arr => arr[Math.floor(next() * arr.length)],
    chance: p => next() < p,
    shuffle: arr => {
      const a = [...arr]
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
      return a
    },
  }
  return rng
}

/** Builds the level for one run: its random data and its 20x20 grid (the map is centred, water around it). */
// A one-row corridor is drawn as a room: wall above, a water channel below it, then a hall that differs per
// level (pools, traps, a notched wall, props). The added floor cannot be reached and every cell next to the
// path stays blocked, so the puzzle is unchanged. `v` picks the variant; the last floor row stays clear for
// the level's data, which the game lays out there.
function roomy(rows, v, need = 0, open = false) {
  if (rows.length !== 1) return rows
  const s = rows[0], n = s.length, m = n + 4 <= SIZE - 2 && v % 3 ? 2 : 1, w0 = n + 2 * m
  if (w0 > SIZE) return rows
  // the hall widens to hold one chest per data item, plus a cell each side
  const W = Math.min(SIZE, Math.max(w0, need + 2)), pl = '#'.repeat(Math.floor((W - w0) / 2)), pr = '#'.repeat(Math.ceil((W - w0) / 2))
  const wall = '#'.repeat(m), side = '.'.padStart(m, '#'), row = f => Array.from({ length: W }, (_, i) => f(i)).join('')
  const ends = row(i => (i === 0 || i === W - 1 ? 'R' : '.'))
  const hall = [
    ['.'.repeat(W), ends],
    ['.'.repeat(W), row(i => (i > 0 && i < W - 1 && ((i + v) % 5 === 0 ? i < W - 2 : (i + v) % 5 === 1 && i > 1) ? '#' : '.')), ends], // small pools, two wide
    ['.'.repeat(W), row(i => ((i + v) % 4 === 1 && i > 0 && i < W - 1 ? 'T' : '.')), ends], // spike traps
    ['.'.repeat(W), row(i => (i > 0 && i < W - 1 && (i + v) % 3 === 0 ? 'R' : '.')), ends], // a row of crates
    ['.'.repeat(W), row(i => (i > 1 && i < W - 2 && i % 2 === 0 ? 'R' : '.')), row(i => (i < 2 || i > W - 3 ? '.' : '#')), '.'.repeat(W)], // storeroom: crates, then a long pool
    ['.'.repeat(W), row(i => (i === 1 || i === W - 2 ? 'R' : (i + v) % 5 === 2 ? 'T' : '.')), ends], // crates and traps
  ][v % 6]
  // vary by level: the divider under the path is water or a crate fence, and half the halls sit above the path
  const fence = open ? '.' : Math.floor(v / 2) % 3 === 1 ? 'R' : '#'
  // an open hall joins the path only before the gate, so the gate still seals the way out
  const under = open ? [...s].map((c, i) => (i < s.indexOf('G') ? '.' : '#')).join('') + '#'.repeat(m) : fence.repeat(n) + side.split('').reverse().join('')
  // open halls get a clear lane in front of the chests, where the hero walks
  const out = [pl + wall + s + wall + pr, pl + side + under + pr, ...(open ? ['.'.repeat(W)] : []), ...hall]
  return Math.floor(v / 6) % 2 ? out.reverse() : out
}

// What the game lays out as chests for a level's data (max 16): a hidden list (12 slices when long), else the
// first list (objects shown as "Di:2"), else a short word's letters, else an object's entries, else the scalars.
// [[from, to, cost], ...] with string room names
export const isEdges = v => Array.isArray(v) && v.length > 0 && v.every(e => Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'string')
export const tag = v => (v && typeof v === 'object' ? Object.values(v).join(':') : String(v)).slice(0, 10)
export function dataItems(data = {}) {
  const n = data.hidden?.length ?? 0
  if (n) return n > 16 ? Array.from({ length: 12 }, (_, k) => `#${Math.round((k * (n - 1)) / 11)}`) : data.hidden.map(() => '?')
  const vals = Object.entries(data).filter(([k]) => k !== 'energy')
  const edges = vals.find(([, v]) => isEdges(v))
  if (edges) return [...new Set(edges[1].flatMap(([a, b]) => [a, b]))].sort() // a road list shows its rooms
  const list = vals.find(([, v]) => Array.isArray(v) && v.length && v.length <= 16)
  if (list) return list[1].map(tag)
  const word = vals.find(([, v]) => typeof v === 'string' && v.length > 1 && v.length <= 12)
  if (word) return word[1].split('')
  const obj = vals.find(([, v]) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 16)
  if (obj) return Object.entries(obj[1]).map(([k, v]) => tag(v && typeof v === 'object' ? k : `${k}:${v}`)) // nested values (graph edges) show just the key
  const scalars = vals.filter(([, v]) => v !== null && typeof v !== 'object').slice(0, 16)
  return scalars.length ? scalars.map(([k, v]) => tag(`${k}:${v}`)) : null
}

export function setup(level, seed) {
  const rng = createRng(seed)
  const data = level.data ? level.data(rng) : {}
  // how many data items the game will lay out as chests (see Game.drawData)
  const raw = typeof level.map === 'function' ? level.map(data, rng) : level.map
  // "submit then walk through the gate" levels get an open hall: the data stands in it, in the hero's reach
  const gateRoom = raw.length === 1 && raw[0] === 'P.G.F'
  const rows = roomy(raw, level.index ?? 0, dataItems(data)?.length ?? 0, gateRoom)
  const w = Math.max(...rows.map(r => r.length)), h = rows.length
  if (w > SIZE || h > SIZE) throw new Error(`Map of ${level.id} is ${w}x${h}, larger than ${SIZE}`)
  const ox = Math.floor((SIZE - w) / 2), oy = Math.floor((SIZE - h) / 2)
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill('#'))
  let start, flag
  rows.forEach((row, y) => [...row.padEnd(w, '#')].forEach((c, x) => {
    if (c === 'P') { start = { x: x + ox, y: y + oy }; c = '.' }
    if (c === 'F') flag = { x: x + ox, y: y + oy }
    if (c === ' ') c = '#'
    grid[y + oy][x + ox] = c
  }))
  if (!start || !flag) throw new Error(`Map of ${level.id} needs a P and an F`)
  // Some levels limit steps to the shortest route of this run's map
  const maxSteps = level.steps ? level.steps(rows) : level.maxSteps
  return { data, grid, start, flag, ox, oy, w, h, maxSteps, gateRoom }
}

class Halt extends Error {}

export const countLines = code => code.split('\n').filter(l => l.trim() && !l.trim().startsWith('//')).length

/** Checks a level asks for before running: line limit, what the code must or must not use. */
export function precheck(level, code) {
  const lines = countLines(code)
  if (level.maxLines && lines > level.maxLines) return `Too long: ${lines} lines. This level allows ${level.maxLines}.`
  // A rule is [test, message]; a list holds rules, or is one rule itself
  const rules = list => !list ? [] : typeof list[1] === 'string' ? [list] : list
  for (const [re, msg] of rules(level.require)) if (!re.test(code)) return msg
  for (const [re, msg] of rules(level.forbid)) if (re.test(code)) return msg
  return null
}

const show = v => typeof v === 'string' ? v : (() => { try { return JSON.stringify(v) } catch { return String(v) } })()

/** Runs the player's code once. Returns the start snapshot, the actions to replay and whether the level is won. */
export function runCode(level, code, seed) {
  const run = setup(level, seed)
  const { data, start, flag, ox, oy } = run
  const { hidden, ...shown } = data // the hidden list is reachable only through peek() and swap()
  const grid = run.grid.map(r => [...r])
  const s = {
    x: start.x, y: start.y, coins: 0, items: [], energy: data.energy ?? level.energy ?? Infinity, startEnergy: data.energy ?? level.energy ?? Infinity,
    steps: 0, t: 0, ops: 0, swaps: 0, gateOpen: false, answer: undefined, submitted: false, correct: false,
    switches: {}, hidden: data.hidden ? [...data.hidden] : null, logs: [], visited: new Set([`${start.x},${start.y}`]),
  }
  const actions = []
  const act = a => { actions.push(a); if (actions.length > MAX_ACTIONS) throw new Error(`Stopped after ${MAX_ACTIONS} actions. Is there a loop that never ends?`) }

  // Switches start as the level's data says (in reading order), otherwise off
  let si = 0
  grid.forEach((row, y) => row.forEach((c, x) => { if (c === 'S') s.switches[`${x},${y}`] = !!data.switches?.[si++] }))

  const gateRule = () => level.gate ? level.gate(s, data)
    : level.answer ? s.correct
      : Object.values(s.switches).length > 0 && Object.values(s.switches).every(Boolean)
  const updateGate = () => {
    const open = !!gateRule()
    if (open !== s.gateOpen) { s.gateOpen = open; act({ t: 'gate', open }) }
  }
  updateGate()

  const cell = (x, y) => x < 0 || y < 0 || x >= SIZE || y >= SIZE ? null : grid[y][x]
  const blocked = (x, y) => {
    const c = cell(x, y)
    return c === null || c === '#' || c === 'R' || c === 'D' || (c === 'G' && !s.gateOpen) || (c === 'L' && !lightGreen(x, s.t))
  }
  const dirOf = dir => {
    if (!DIRS[dir]) throw new Error(`Unknown direction ${show(dir)}. Use "right", "left", "up" or "down".`)
    return DIRS[dir]
  }

  const move = (dir, n = 1) => {
    const [dx, dy] = dirOf(dir)
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) throw new Error(`${dir}() needs a whole number of steps, got ${show(n)} (${typeof n}).`)
    let moved = 0
    for (let i = 0; i < n; i++) {
      // walls and water are deadly, so a huge right(100) cannot reach the goal by luck; crates and doors only stop you
      if (cell(s.x + dx, s.y + dy) === '#') { act({ t: 'crash', dir }); throw new Halt('You crashed into a wall or fell in the water. Count your steps.') }
      if (blocked(s.x + dx, s.y + dy)) { act({ t: 'bump', dir }); break }
      if (s.energy <= 0) throw new Error('Out of energy.')
      s.x += dx; s.y += dy; s.steps++; s.t++; moved++
      if (s.energy !== Infinity) s.energy--
      s.visited.add(`${s.x},${s.y}`)
      act({ t: 'move', dir, x: s.x, y: s.y, time: s.t, energy: s.energy })
      const c = grid[s.y][s.x]
      if (c === 'C' || (c >= '1' && c <= '9')) { s.coins += c === 'C' ? 1 : +c; grid[s.y][s.x] = '.'; act({ t: 'take', x: s.x, y: s.y }) }
      else if (c === 'K') { s.items.push('key'); grid[s.y][s.x] = '.'; act({ t: 'take', x: s.x, y: s.y }) }
      else if (c === 'E') { s.energy += level.pack ?? 5; grid[s.y][s.x] = '.'; act({ t: 'take', x: s.x, y: s.y, energy: s.energy }) }
      else if (c === 'T') { act({ t: 'trap' }); throw new Halt('You stepped on a trap.') }
      else if (c === 'M') { act({ t: 'mimic', x: s.x, y: s.y }); act({ t: 'trap' }); throw new Halt('That chest was a mimic. Only the C on map() is real.') }
    }
    return moved
  }
  const here = () => `${s.x},${s.y}`

  const api = {
    data: structuredClone(shown),
    move,
    right: (n) => move('right', n), left: (n) => move('left', n), up: (n) => move('up', n), down: (n) => move('down', n),
    wait: () => { s.t++; act({ t: 'wait', time: s.t }) },
    isBlocked: dir => { const [dx, dy] = dirOf(dir); return blocked(s.x + dx, s.y + dy) },
    look: dir => {
      const [dx, dy] = dirOf(dir), c = cell(s.x + dx, s.y + dy)
      return c === null ? 'edge' : c >= '1' && c <= '9' ? 'coin' : NAMES[c]
    },
    atFlag: () => s.x === flag.x && s.y === flag.y,
    here: () => { const c = grid[s.y][s.x]; return c >= '1' && c <= '9' ? 'coin' : NAMES[c] },
    position: () => ({ x: s.x - ox, y: s.y - oy }),
    map: () => Array.from({ length: run.h }, (_, y) => Array.from({ length: run.w }, (_, x) =>
      x + ox === s.x && y + oy === s.y ? 'P' : grid[y + oy][x + ox]).join('')),
    open: () => {
      const doors = Object.values(DIRS).map(([dx, dy]) => [s.x + dx, s.y + dy]).filter(([x, y]) => cell(x, y) === 'D')
      if (!doors.length) throw new Error('There is no door next to you.')
      if (!s.items.includes('key')) throw new Error('This door is locked. You need a key.')
      s.items.splice(s.items.indexOf('key'), 1)
      const [x, y] = doors[0]
      grid[y][x] = '.'
      act({ t: 'open', x, y })
    },
    press: () => {
      if (!(here() in s.switches)) throw new Error('press() works only when you stand on a switch.')
      s.switches[here()] = !s.switches[here()]
      act({ t: 'press', x: s.x, y: s.y, on: s.switches[here()] })
      updateGate()
    },
    switchOn: () => {
      if (!(here() in s.switches)) throw new Error('switchOn() works only when you stand on a switch.')
      return s.switches[here()]
    },
    submit: value => {
      if (s.submitted) throw new Error('You can submit only once per run.')
      s.submitted = true
      s.answer = structuredClone(value)
      s.correct = !!level.answer?.(data, s.answer, s)
      act({ t: 'submit', ok: s.correct, value: s.answer, text: `submit(${show(value)}): ${s.correct ? 'correct!' : 'not correct'}` })
      updateGate()
      return s.correct
    },
    coins: () => s.coins,
    energy: () => s.energy,
    inventory: () => [...s.items],
    size: () => s.hidden?.length ?? 0,
    peek: i => {
      if (!s.hidden) throw new Error('This level has no hidden list.')
      if (level.maxOps && ++s.ops > level.maxOps) throw new Error(`Operation limit reached: ${level.maxOps} peeks and swaps.`)
      if (!Number.isInteger(i) || i < 0 || i >= s.hidden.length) throw new Error(`peek(${show(i)}) is outside the list (0 to ${s.hidden.length - 1}).`)
      act({ t: 'peek', i, value: s.hidden[i] })
      return s.hidden[i]
    },
    swap: (i, j) => {
      if (!s.hidden) throw new Error('This level has no hidden list.')
      if (level.maxOps && ++s.ops > level.maxOps) throw new Error(`Operation limit reached: ${level.maxOps} peeks and swaps.`)
      if (level.maxSwaps && ++s.swaps > level.maxSwaps) throw new Error(`Swap limit reached: ${level.maxSwaps} swaps.`)
      for (const k of [i, j]) if (!Number.isInteger(k) || k < 0 || k >= s.hidden.length) throw new Error(`swap(${show(i)}, ${show(j)}) is outside the list.`)
      ;[s.hidden[i], s.hidden[j]] = [s.hidden[j], s.hidden[i]]
      act({ t: 'swap', i, j })
      updateGate()
    },
  }
  const print = (...a) => { const text = a.map(show).join(' '); s.logs.push(text); act({ t: 'log', text }) }
  api.print = print
  api.console = { log: print, error: print, warn: print }

  const snapshot = { grid: run.grid, start, flag, switches: { ...s.switches }, gateOpen: s.gateOpen, energy: s.energy, data: shown }
  let error = null, message
  const pre = precheck(level, code)
  if (pre) error = pre
  else {
    try {
      const names = Object.keys(api)
      // The code runs in its own block, so a variable may reuse a command name (let left = 0)
      new Function(...names, '"use strict"; {\n' + code + '\n}')(...names.map(n => api[n]))
    } catch (e) {
      if (e instanceof Halt) error = e.message
      else if (e instanceof RangeError && /call stack/i.test(e.message)) error = 'Too much recursion: does your function have a base case?'
      else {
        const line = /<anonymous>:(\d+):\d+/.exec(e.stack || '')?.[1]
        error = `${e.name === 'Error' ? '' : e.name + ': '}${e.message}${line ? ` (line ${line - 3})` : ''}`
      }
    }
  }

  const atFlag = s.x === flag.x && s.y === flag.y
  s.coinsLeft = grid.flat().filter(c => c === 'C' || (c >= '1' && c <= '9')).length
  if (!error) {
    if (run.maxSteps && s.steps > run.maxSteps) message = `You used ${s.steps} steps. The shortest route takes ${run.maxSteps}.`
    else if (!atFlag) message = 'The code finished, but you are not on the flag.'
    else {
      const ok = level.check ? level.check(s, data, code) : true
      if (ok !== true) message = typeof ok === 'string' ? ok : 'Not quite: the goal is not met yet.'
    }
  }
  const won = !error && !message
  return {
    won, error, message: won ? 'Level complete!' : (error || message),
    snapshot, actions, logs: s.logs,
    stats: { steps: s.steps, coins: s.coins, ops: s.ops, lines: countLines(code) },
  }
}
