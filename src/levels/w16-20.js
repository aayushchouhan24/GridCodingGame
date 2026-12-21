// Worlds 16-20: expert logic. Greedy, backtracking, dynamic programming, state machines, final mastery.
import { carve, maze, scatter, shortest, find, RECURSION, LOOP, same } from './helpers.js'

const GATE = ['P.G.F']

// Cells of a maze with exactly one open neighbour
function deadEnds(rows) {
  const out = []
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === '#') return
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => (rows[y + dy]?.[x + dx] ?? '#') !== '#').length
    if (n === 1) out.push([x, y])
  }))
  return out
}
const put = (rows, [x, y], c) => rows.map((r, ry) => ry === y ? r.slice(0, x) + c + r.slice(x + 1) : r)
function minCoins(coins, amount) {
  const best = [0]
  for (let a = 1; a <= amount; a++) best[a] = Math.min(...coins.filter(c => c <= a).map(c => best[a - c] + 1))
  return best[amount]
}
function cheapest(edges, from, to) {
  const dist = { [from]: 0 }, done = new Set()
  for (;;) {
    const open = Object.keys(dist).filter(n => !done.has(n))
    if (!open.length) return Infinity
    const n = open.reduce((a, b) => dist[a] <= dist[b] ? a : b)
    if (n === to) return dist[n]
    done.add(n)
    for (const [a, b, c] of edges) for (const [x, y] of [[a, b], [b, a]]) if (x === n && !(dist[y] <= dist[n] + c)) dist[y] = dist[n] + c
  }
}
// A corridor of events for the boss levels: R/T are jumped over (up, right 2, down), the rest are walked onto
function eventCorridor(r, kinds) {
  const mid = Array(17).fill('.')
  let keys = 0
  for (let x = 2; x < 15; x += r.int(3, 4)) {
    let c = r.pick(kinds)
    if (c === 'D' && keys === 0) c = 'K'
    if (c === 'K') keys++
    if (c === 'D') keys--
    mid[x] = c
  }
  const jump = c => c === 'R' || c === 'T'
  const top = mid.map((c, x) => jump(mid[x - 1]) || jump(c) || jump(mid[x + 1]) ? '.' : '#')
  return { mid: mid.join(''), top: top.join(''), switches: mid.filter(c => c === 'S').map(() => r.chance(0.5)) }
}

export default [
  {
    name: 'Greedy Algorithms', concept: 'Making optimal local decisions', difficulty: 'Expert',
    intro: `A greedy algorithm takes the best-looking choice at every step and never looks back.
It is fast and often right: fewest coins with 25/10/5/1, most meetings by earliest end time, refuel as late as possible.
But not always: with coins 1, 3, 4, greedy pays 6 as 4+1+1, while 3+3 is better. Then you need something smarter.`,
    levels: [
      {
        name: 'First Best Choice', goal: 'Three pockets hold coins worth data.values. Take only the most valuable one, then reach the flag.',
        data: r => ({ values: r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3) }),
        map: d => ['##' + d.values.join('##') + '##', 'P.........F'],
        check: (s, d) => s.coins === Math.max(...d.values) || `You took ${s.coins}; the best pocket held ${Math.max(...d.values)}.`,
        hint: 'Find the index of the biggest value. Pocket i is at x = 2 + 3 * i.',
      },
      {
        name: 'Energy Saver', goal: 'A road of data.length km, a tank for data.tank km, stations at data.stations. Submit the fewest refuels to reach the end.',
        data: r => {
          const length = r.int(40, 70), tank = r.int(8, 12), stations = []
          for (let p = r.int(2, tank); p < length; p += r.int(2, tank)) stations.push(p)
          return { length, tank, stations }
        },
        map: GATE,
        answer: (d, v) => {
          let reach = d.tank, stops = 0, best = 0
          for (const p of [...d.stations, d.length]) {
            if (p > reach) { reach = best + d.tank; stops++ }
            best = p
          }
          return v === stops
        },
        hint: 'Drive as far as the tank allows, then refuel at the last station you passed.',
      },
      {
        name: 'Coin Strategy', goal: 'Pay data.amount with coins of 25, 10, 5 and 1. Submit the fewest coins needed.',
        data: r => ({ amount: r.int(11, 99) }), map: GATE, answer: (d, v) => v === minCoins([25, 10, 5, 1], d.amount),
        hint: 'Take as many 25s as fit, then 10s, then 5s, then 1s.',
      },
      {
        name: 'Greedy Route', goal: 'data.meetings holds [start, end] times. Submit the most meetings you can attend without overlap (one may start when another ends).',
        data: r => ({ meetings: Array.from({ length: 9 }, () => { const s = r.int(0, 20); return [s, s + r.int(1, 6)] }) }),
        map: GATE,
        answer: (d, v) => { let end = -1, n = 0; for (const [s, e] of [...d.meetings].sort((a, b) => a[1] - b[1])) if (s >= end) { n++; end = e } return v === n },
        hint: 'Sort by end time. Take each meeting that starts after the last one you took ended.',
      },
      {
        name: 'Greedy Boss', goal: 'Boss: coins are 1, 3 and 4. Submit the fewest coins that pay data.amount. Greedy is not enough here.',
        data: r => ({ amount: r.int(10, 60) }), map: GATE, answer: (d, v) => v === minCoins([1, 3, 4], d.amount),
        hint: 'best[a] = 1 + the smallest of best[a - 1], best[a - 3], best[a - 4]. Build it up from best[0] = 0.',
      },
    ],
  },
  {
    name: 'Backtracking', concept: 'Explore, fail, and undo', difficulty: 'Expert',
    intro: `Backtracking tries a choice, goes deeper, and undoes the choice when it leads nowhere.
\`\`\`
function solve(i, chosen) {
  if (done(chosen)) return chosen
  for (const option of options(i)) {
    chosen.push(option)
    const found = solve(i + 1, chosen)
    if (found) return found
    chosen.pop()          // undo, try the next option
  }
  return null
}
\`\`\``,
    levels: [
      {
        name: 'Dead End', goal: 'A new maze every run. When a path is blocked, go back and try another.',
        map: (d, r) => maze(r, 5, 5), require: [[/\b(for|while)\s*\(|function/, 'Use a loop or a function to explore.']],
        hint: 'Recursive explore: try each open direction, walk back when it fails.',
      },
      {
        name: 'Key Combination', goal: 'Submit the positions of some numbers in data.nums that add up to exactly data.target.',
        data: r => { const nums = Array.from({ length: 9 }, () => r.int(1, 20)); const pick = r.shuffle([...nums.keys()]).slice(0, r.int(3, 5)); return { nums, target: pick.reduce((a, i) => a + nums[i], 0) } },
        map: GATE,
        answer: (d, v) => Array.isArray(v) && new Set(v).size === v.length && v.every(i => Number.isInteger(i) && i >= 0 && i < d.nums.length) && v.reduce((a, i) => a + d.nums[i], 0) === d.target,
        hint: 'try(i, sum, picked): skip number i, or take it. Stop when sum === target.',
      },
      {
        name: 'Switch Puzzle', goal: 'Pressing switch i flips lights i-1, i and i+1. Submit which switches to press so every light in data.lights is on.',
        data: r => {
          let lights
          do {
            lights = Array(7).fill(true)
            for (let i = 0; i < 7; i++) if (r.chance(0.5)) for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < 7) lights[j] = !lights[j]
          } while (lights.every(Boolean))
          return { lights }
        },
        map: GATE,
        answer: (d, v) => {
          if (!Array.isArray(v)) return false
          const l = [...d.lights]
          for (const i of v) for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < l.length) l[j] = !l[j]
          return l.every(Boolean)
        },
        hint: 'Each switch is pressed or not: 2^7 = 128 choices. Try them with backtracking (or check every combination).',
      },
      {
        name: 'Branching Maze', goal: 'Coins wait at every dead end. Collect them all, then return to the flag next to the start.', require: [RECURSION],
        map: (d, r) => {
          let rows = maze(r, 5, 5).map(row => row.replace('F', '.'))
          for (const e of deadEnds(rows)) if (!(e[0] === 0 && e[1] === 0)) rows = put(rows, e, 'C')
          return rows.map((row, y) => (y === 0 ? 'F' : '#') + row)
        },
        check: s => s.coinsLeft === 0 || `${s.coinsLeft} coins are still in the maze.`,
        hint: 'explore(cameFrom): for each open direction other than cameFrom, move, explore(opposite), move back. Then left().',
      },
      {
        name: 'Backtracking Boss', goal: 'Boss: place data.n queens on an n x n board so none attack each other. Submit their columns, row by row.',
        data: r => ({ n: r.int(5, 8) }), map: GATE,
        answer: (d, v) => Array.isArray(v) && v.length === d.n && v.every((c, i) => Number.isInteger(c) && c >= 0 && c < d.n && v.every((c2, j) => j === i || (c2 !== c && Math.abs(c2 - c) !== Math.abs(j - i)))),
        hint: 'place(row): for each column, if no earlier queen shares the column or a diagonal, place it and call place(row + 1).',
      },
    ],
  },
  {
    name: 'Dynamic Programming', concept: 'Reuse previously calculated results', difficulty: 'Expert',
    intro: `Dynamic programming solves each small problem once and stores the answer, so bigger problems reuse it.
\`\`\`
const ways = [1, 1]                  // ways to reach step 0 and step 1
for (let i = 2; i <= n; i++) ways[i] = ways[i - 1] + ways[i - 2]
\`\`\`
Plain recursion would redo the same work again and again, and some levels here are too big for that.`,
    levels: [
      {
        name: 'Staircase Ways', goal: 'You climb 1 or 2 steps at a time. Submit how many ways there are to climb data.n steps.',
        data: r => ({ n: r.int(5, 45) }), map: GATE,
        answer: (d, v) => { let a = 1, b = 1; for (let i = 2; i <= d.n; i++) [a, b] = [b, a + b]; return v === b },
        hint: 'ways(n) = ways(n - 1) + ways(n - 2), with ways(0) = ways(1) = 1.',
      },
      {
        name: 'Minimum Energy', goal: 'Step i of the stairs costs data.cost[i]. Start on step 0 or 1, climb 1 or 2 at a time, reach the top (past the last step). Submit the lowest total.',
        data: r => ({ cost: Array.from({ length: r.int(8, 14) }, () => r.int(1, 20)) }), map: GATE,
        answer: (d, v) => { const c = d.cost, b = [c[0], c[1]]; for (let i = 2; i < c.length; i++) b[i] = c[i] + Math.min(b[i - 1], b[i - 2]); return v === Math.min(b.at(-1), b.at(-2)) },
        hint: 'best[i] = cost[i] + min(best[i - 1], best[i - 2]). The answer is the smaller of the last two.',
      },
      {
        name: 'Memoized Maze', goal: 'This room is data.grid: "." floor, "#" crates. Moving only right or down, submit how many routes lead from the top left to the bottom right. Then walk one of them out through the gate.',
        data: r => {
          for (;;) {
            const grid = Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => (x + y > 0 && x + y < 30 && r.chance(0.12)) ? '#' : '.').join(''))
            const ways = countRoutes(grid)
            if (ways > 1000) return { grid, ways }
          }
        },
        // the grid is the room itself; the gate and exit sit past the bottom right corner
        map: d => d.grid.map((row, y) => [...row].map((c, x) => (x + y === 0 ? 'P' : c === '#' ? 'R' : '.')).join('') + (y === d.grid.length - 1 ? 'GF' : '##')),
        dataOnMap: true, answer: (d, v) => v === d.ways,
        hint: 'routes[y][x] = routes[y - 1][x] + routes[y][x - 1] on open tiles, 0 on walls. To walk out, prefer right whenever the end can still be reached from there.',
      },
      {
        name: 'Grid Optimization', goal: 'Each tile holds a pile of coins: data.grid[y][x] is its cost. Moving right or down, submit the cheapest total from top left to bottom right (both corners count), then walk that path out through the gate.',
        data: r => ({ grid: Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => r.int(1, 9))) }), dataOnMap: true,
        map: d => d.grid.map((row, y) => row.map((v, x) => (x + y === 0 ? 'P' : String(v))).join('') + (y === 9 ? 'GF' : '##')),
        answer: (d, v) => {
          const g = d.grid, b = g.map(row => row.map(() => 0))
          g.forEach((row, y) => row.forEach((c, x) => { b[y][x] = c + (x || y ? Math.min(y ? b[y - 1][x] : Infinity, x ? b[y][x - 1] : Infinity) : 0) }))
          return v === b[9][9]
        },
        hint: 'best[y][x] = grid[y][x] + min(best above, best to the left).',
      },
      {
        name: 'DP Boss', goal: 'Boss: your bag holds data.capacity kg. Each item has a weight w and value v. Submit the highest total value that fits.',
        data: r => ({ capacity: r.int(25, 40), items: Array.from({ length: 14 }, () => ({ w: r.int(1, 10), v: r.int(1, 30) })) }), map: GATE,
        answer: (d, v) => { const b = Array(d.capacity + 1).fill(0); for (const it of d.items) for (let c = d.capacity; c >= it.w; c--) b[c] = Math.max(b[c], b[c - it.w] + it.v); return v === b[d.capacity] },
        hint: 'best[c] = the best value with capacity c. For each item, go c from high to low: best[c] = max(best[c], best[c - w] + v).',
      },
    ],
  },
  {
    name: 'State Machines & System Logic', concept: 'Managing states and transitions', difficulty: 'Expert',
    intro: `A state machine is always in one state, and events move it to another.
\`\`\`
let state = "idle"
for (const e of events) {
  if (e === "start") state = "moving"
  else if (e === "stop") state = "stopped"
}
\`\`\`
Here the world has state too: switches, gates, doors, and traffic lights that change with time. \`wait()\` lets one tick pass.`,
    levels: [
      {
        name: 'Locked State', goal: 'The door starts "locked". Apply data.events ("lock", "unlock", "toggle") and submit the final state.',
        data: r => ({ events: Array.from({ length: 12 }, () => r.pick(['lock', 'unlock', 'toggle', 'toggle'])) }), map: GATE,
        answer: (d, v) => v === d.events.reduce((s, e) => e === 'lock' ? 'locked' : e === 'unlock' ? 'unlocked' : s === 'locked' ? 'unlocked' : 'locked', 'locked'),
        hint: 'let state = "locked"; for each event: lock, unlock, or flip.',
      },
      {
        name: 'Robot States', goal: 'Run data.events on the robot (you). "start" and "stop" change the state; "step" moves 1 tile only while moving; "turn" switches the direction between right and down.',
        data: r => {
          for (;;) {
            const events = Array.from({ length: 18 }, () => r.pick(['start', 'stop', 'step', 'step', 'step', 'turn']))
            if (robotMoves(events).length >= 4) return { events }
          }
        },
        map: d => carve(robotMoves(d.events), { traps: true }),
        hint: 'let moving = false, dir = "right"; on "step": if (moving) move(dir)',
      },
      {
        name: 'Switch System', goal: 'data.wiring[i] lists the lamps switch i flips. All lamps start off. Submit which switches to press so all 4 lamps are on.',
        data: r => {
          for (;;) {
            const wiring = Array.from({ length: 4 }, () => [0, 1, 2, 3].filter(() => r.chance(0.5)))
            for (let m = 1; m < 16; m++) {
              const on = Array(4).fill(false)
              for (let i = 0; i < 4; i++) if (m >> i & 1) for (const l of wiring[i]) on[l] = !on[l]
              if (on.every(Boolean)) return { wiring }
            }
          }
        },
        map: GATE,
        answer: (d, v) => { if (!Array.isArray(v)) return false; const on = Array(4).fill(false); for (const i of v) for (const l of d.wiring[i] || []) on[l] = !on[l]; return on.every(Boolean) },
        hint: 'Try all 16 combinations of the 4 switches and simulate the lamps for each.',
      },
      {
        name: 'Traffic Lights', goal: 'Lights turn red and green as time passes. Wait at red, go at green.', require: [/wait\(\)/, 'Use wait() at red lights.'],
        map: ['P..L...L.L...F'],
        hint: 'while (!atFlag()) { if (isBlocked("right")) wait(); else right() }',
      },
      {
        name: 'System Boss', goal: 'Boss: a random corridor with lights, keys and doors, switches, rocks and traps. Turn every switch on so the last gate opens.',
        require: [LOOP],
        data: r => eventCorridor(r, ['R', 'T', 'S', 'L', 'K', 'D', 'C']),
        map: d => [d.top + '###', 'P' + d.mid.slice(1) + 'G.F'],
        gate: s => Object.values(s.switches).every(Boolean),
        hint: 'One loop: look("right") decides: jump rocks and traps, wait at red lights, open() doors, else step. After a step, press() an off switch.',
      },
    ],
  },
  {
    name: 'Final Algorithmic Mastery', concept: 'Complete logical mastery', difficulty: 'Final',
    intro: `Everything at once. Every map is new on every run and your code is checked on other versions too.
Plan with \`map()\`, keep state in variables and data structures, split the work into functions.`,
    levels: [
      {
        name: 'The Forgotten Maze', goal: 'A big maze with 5 coins hidden in it. Collect them all, then reach the flag.',
        map: (d, r) => scatter(maze(r, 7, 6), r, 'C', 5, '.', ['0,0']),
        check: s => s.coinsLeft === 0 || `${s.coinsLeft} coins are still in the maze.`,
        hint: 'BFS from where you stand to the nearest coin, walk it, repeat; then BFS to the flag.',
      },
      {
        name: 'The Lost Inventory', goal: 'Walk the corridor: open doors with the keys you find, and submit the values of the coins you took, in order, at the gate.',
        data: r => {
          const mid = Array(16).fill('.')
          let keys = 0
          for (let x = 1; x < 16; x += r.int(2, 3)) {
            let c = r.pick(['K', 'D', 'c'])
            if (c === 'D' && !keys) c = 'K'
            if (c === 'K') keys++
            if (c === 'D') keys--
            mid[x] = c === 'c' ? String(r.int(1, 9)) : c
          }
          return { row: mid.join('') }
        },
        map: d => ['P' + d.row.slice(1) + 'G.F'],
        answer: (d, v) => same(v, [...d.row].filter(c => c >= '1' && c <= '9').map(Number)),
        hint: 'Read map()[0] once to learn the coin values, or check look("right") as you go. Doors: open().',
      },
      {
        name: 'The Ancient Network', goal: 'data.edges lists [from, to, cost] roads between rooms A to H (both ways). Submit the cheapest route from "A" to "H" as a list of rooms.',
        data: r => {
          const nodes = [...'ABCDEFGH'], edges = []
          for (let i = 1; i < 8; i++) edges.push([nodes[i], nodes[r.int(0, i - 1)], r.int(1, 9)])
          for (let k = 0; k < 6; k++) { const a = r.pick(nodes), b = r.pick(nodes); if (a !== b && !edges.some(e => e.includes(a) && e.includes(b))) edges.push([a, b, r.int(1, 9)]) }
          return { edges }
        },
        map: GATE,
        answer: (d, v) => {
          if (!Array.isArray(v) || v[0] !== 'A' || v.at(-1) !== 'H') return false
          let cost = 0
          for (let i = 1; i < v.length; i++) { const e = d.edges.find(e => e.includes(v[i - 1]) && e.includes(v[i]) && v[i - 1] !== v[i]); if (!e) return false; cost += e[2] }
          return cost === cheapest(d.edges, 'A', 'H')
        },
        hint: 'Dijkstra, and remember for each room which room you reached it from. Then rebuild the route backwards from "H".',
      },
      {
        name: 'The Infinite Dungeon', goal: 'Not enough energy to walk straight to the flag. Pick the right energy pack (+8) on the way.',
        learn: '`energy()` is your energy now. Each step costs 1.',
        pack: 8,
        data: r => {
          for (;;) {
            let rows = Array.from({ length: 11 }, (_, y) => Array.from({ length: 13 }, (_, x) => (x + y > 1 && x + y < 21 && r.chance(0.22)) ? 'R' : '.').join(''))
            rows = put(put(rows, [0, 0], 'P'), [12, 10], 'F')
            rows = scatter(rows, r, 'E', 3)
            const direct = shortest(rows, [0, 0], [12, 10], '#RDGTE')
            if (!direct) continue
            const energy = direct.length - 1 - 3
            const packs = []
            rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'E') packs.push([x, y]) }))
            const ok = packs.some(e => { const a = shortest(rows, [0, 0], e), b = shortest(rows, e, [12, 10]); return a && b && a.length - 1 <= energy && a.length - 1 + b.length - 1 <= energy + 8 })
            if (ok) return { rows, energy }
          }
        },
        map: d => d.rows,
        hint: 'BFS distances from you and from the flag. Choose a pack you can reach, from which the flag is still reachable with what is left + 8.',
      },
      {
        name: 'The Final Portal', goal: 'Final boss: a new dungeon every run. Find the key, avoid the traps, open the door before the portal.',
        require: [/map\(\)/, 'Plan with map().'],
        map: (d, r) => {
          for (;;) {
            let rows = maze(r, 7, 6)
            const route = shortest(rows, [0, 0], find(rows, 'F'))
            rows = put(rows, route.at(-2), 'D')
            const ends = r.shuffle(deadEnds(rows).filter(([x, y]) => !(x === 0 && y === 0) && rows[y][x] === '.'))
            const key = ends.find(e => shortest(rows, [0, 0], e))
            if (!key) continue
            rows = put(rows, key, 'K')
            for (const e of ends.filter(e => e !== key).slice(0, 4)) rows = put(rows, e, 'T')
            return rows
          }
        },
        hint: 'BFS to the key avoiding traps and the door. Then BFS to the portal with the door treated as open; open() when it is next to you.',
      },
    ],
  },
]

function countRoutes(grid) {
  const n = grid.length, b = Array.from({ length: n }, () => Array(n).fill(0))
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (grid[y][x] === '#') continue
    b[y][x] = x === 0 && y === 0 ? 1 : (y ? b[y - 1][x] : 0) + (x ? b[y][x - 1] : 0)
  }
  return b[n - 1][n - 1]
}

function robotMoves(events) {
  let moving = false, dir = 'right'
  const moves = []
  for (const e of events) {
    if (e === 'start') moving = true
    else if (e === 'stop') moving = false
    else if (e === 'turn') dir = dir === 'right' ? 'down' : 'right'
    else if (moving) moves.push([dir, 1])
  }
  return moves
}
