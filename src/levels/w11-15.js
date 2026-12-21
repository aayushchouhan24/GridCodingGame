// Worlds 11-15: algorithms. Recursion, searching, sorting, data structures, graphs.
import { carve, maze, scatter, shortest, find, LOOP, ARRAY, RECURSION, NO_SORT, same } from './helpers.js'

const GATE = ['P.G.F']
const NO_LOOPS = [/\b(for|while)\s*\(/, 'No loops in this level: use recursion.']
const WORDS = ['apple', 'pearl', 'stone', 'bread', 'skull', 'sword', 'shell', 'lemon']
const NAMES = ['Ada', 'Bo', 'Cy', 'Di', 'Eve', 'Fin', 'Gus']
const sorted = a => a.every((v, i) => i === 0 || a[i - 1] <= v)
const sortedHiddenGate = s => sorted(s.hidden)

// A connected graph of rooms A..F: a random tree plus a few extra edges, with costs
function graph(r, weighted) {
  const nodes = [...'ABCDEF'], edges = []
  const has = (a, b) => edges.some(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))
  for (let i = 1; i < 6; i++) edges.push([nodes[i], nodes[r.int(0, i - 1)], r.int(1, 9)])
  for (let k = 0; k < 4; k++) { const a = r.pick(nodes), b = r.pick(nodes); if (a !== b && !has(a, b)) edges.push([a, b, r.int(1, 9)]) }
  return weighted ? edges : Object.fromEntries(nodes.map(n => [n, edges.filter(e => e.includes(n)).map(e => e[0] === n ? e[1] : e[0]).sort()]))
}
function dijkstra(edges, from, to) {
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
// Open field with random rocks, P top left, F bottom right, re-rolled until a route exists
function field(r, w, h, density) {
  for (;;) {
    const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (x + y > 1 && x + y < w + h - 3 && r.chance(density)) ? 'R' : '.').join(''))
    rows[0] = 'P' + rows[0].slice(1)
    rows[h - 1] = rows[h - 1].slice(0, -1) + 'F'
    if (shortest(rows, [0, 0], [w - 1, h - 1])) return rows
  }
}

export default [
  {
    name: 'Recursion', concept: 'Functions calling themselves', difficulty: 'Advanced',
    intro: `A recursive function calls itself on a smaller problem, until a base case stops it.
\`\`\`
function walk(n) {
  if (n === 0) return   // base case: stop
  right()
  walk(n - 1)           // the rest of the problem
}
walk(5)
\`\`\`
No loops needed: each call does one step and hands the rest on.`,
    levels: [
      {
        name: 'First Call', goal: 'The flag is data.n tiles right. Write walk(n) that calls itself.', require: [RECURSION], forbid: [NO_LOOPS],
        data: r => ({ n: r.int(4, 12) }), map: d => ['P' + '.'.repeat(d.n - 1) + 'FTT'],
        hint: 'function walk(n) { if (n === 0) return; right(); walk(n - 1) }  then walk(data.n)',
      },
      {
        name: 'Staircase', goal: 'Climb the stairs (up, right) until you reach the flag. Their height changes.', require: [RECURSION], forbid: [NO_LOOPS],
        data: r => ({ h: r.int(4, 9) }), map: d => carve(Array.from({ length: d.h }, () => [['up', 1], ['right', 1]]).flat(), { traps: true }),
        hint: 'function climb() { if (atFlag()) return; up(); right(); climb() }',
      },
      {
        name: 'Recursive Corridor', goal: 'The same U-turn repeats a random number of times. Recurse until the flag.', require: [RECURSION], forbid: [NO_LOOPS],
        data: r => ({ n: r.int(2, 4) }), map: d => carve(Array.from({ length: d.n }, () => [['down', 2], ['right', 2], ['up', 2], ['right', 2]]).flat()),
        hint: 'One call does one U-turn, then calls itself unless atFlag().',
      },
      {
        name: 'Base Case', goal: 'This recursion never stops. Add the base case.', require: [RECURSION], forbid: [NO_LOOPS],
        data: r => ({ n: r.int(3, 12) }), map: d => ['P' + '.'.repeat(d.n - 1) + 'FT'],
        starter: 'function walk(n) {\n  right()\n  walk(n - 1)\n}\nwalk(data.n)\n', hint: 'Stop when n is 0, before moving.',
      },
      {
        name: 'Recursive Maze', goal: 'Boss: a new maze every run. Explore it with a recursive function that backs out of dead ends.', require: [RECURSION],
        map: (d, r) => maze(r, 6, 6),
        hint: 'solve(from): if atFlag() return true. For each direction except where you came from: if it is open, move, and if solve(back) is true return true; else move back. Return false.',
      },
    ],
  },
  {
    name: 'Searching Algorithms', concept: 'Finding data efficiently', difficulty: 'Advanced',
    intro: `The list here is hidden: \`peek(i)\` reads position i, \`size()\` gives its length. Each peek costs one operation, and levels limit them.
Linear search checks every item. Binary search, on a sorted list, halves the range each time:
\`\`\`
let lo = 0, hi = size() - 1
while (lo <= hi) {
  const mid = Math.floor((lo + hi) / 2)
  if (peek(mid) < target) lo = mid + 1
  else hi = mid - 1
}
\`\`\``,
    levels: [
      {
        name: 'Find the Coin', goal: 'The hidden list is all 0 except one 1. Submit its position.', require: [LOOP], maxOps: 10,
        data: r => { const hidden = Array(10).fill(0); hidden[r.int(0, 9)] = 1; return { hidden } },
        map: GATE, answer: (d, v) => v === d.hidden.indexOf(1), hint: 'for (let i = 0; i < size(); i++) if (peek(i) === 1) ...',
      },
      {
        name: 'Key Search', goal: 'Find data.target in a hidden list of 100 numbers. Limit: 100 peeks.', require: [LOOP], maxOps: 100,
        data: r => { const hidden = r.shuffle(Array.from({ length: 900 }, (_, i) => i + 100)).slice(0, 100); return { hidden, target: r.pick(hidden) } },
        map: GATE, answer: (d, v) => d.hidden[v] === d.target, hint: 'Stop the loop as soon as you find it.',
      },
      {
        name: 'Binary Gate', goal: 'The hidden list of 1000 numbers is sorted. Find data.target in at most 10 peeks.', require: [LOOP], maxOps: 10,
        data: r => { let v = 0; const hidden = Array.from({ length: 1000 }, () => (v += r.int(1, 5))); return { hidden, target: r.pick(hidden) } },
        map: GATE, answer: (d, v) => d.hidden[v] === d.target, hint: 'Look at the middle. Too small? The target is in the right half.',
      },
      {
        name: 'Treasure Grid', goal: 'A room full of chests: every one is a mimic (M) except the real one (C). Read map(), walk the clear lanes to the C, open it, then reach the exit.',
        learn: '`map()` returns an array of strings, one per row. `map()[y][x]` is the tile at column x, row y. P is you.',
        require: [/map\(\)/, 'Search the room with map().'], forbid: [[/look\(|isBlocked\(/, 'Find the coin with map(), not by walking around.']],
        // chests on odd columns and rows; the even ones are clear lanes
        map: (d, r) => { const real = r.int(0, 23); return Array.from({ length: 9 }, (_, y) => Array.from({ length: 13 }, (_, x) => (x + y === 0 ? 'P' : x === 12 && y === 0 ? 'F' : x % 2 && y % 2 ? ((y >> 1) * 6 + (x >> 1) === real ? 'C' : 'M') : '.')).join('')) },
        check: s => s.coins === 1 || 'Take the coin first.',
        hint: 'Two nested loops find the C at (x, y). Mimics sit on odd rows and columns, so walk the even lane x - 1 down to row y, step right(1) into it, then up(1) and along row y - 1.',
      },
      {
        name: 'Search Boss', goal: 'Boss: the sorted hidden list has repeats. Submit the FIRST position whose value is >= data.target. At most 10 peeks.', require: [LOOP], maxOps: 10,
        data: r => { let v = 0; const hidden = Array.from({ length: 1000 }, () => (v += r.int(0, 3))); return { hidden, target: r.int(hidden[1], hidden[998]) } },
        map: GATE, answer: (d, v) => v === d.hidden.findIndex(x => x >= d.target),
        hint: 'Binary search that keeps going after a match: if peek(mid) >= target, remember mid and search left.',
      },
    ],
  },
  {
    name: 'Sorting Algorithms', concept: 'Ordering data', difficulty: 'Advanced',
    intro: `Sorting puts items in order. You write the algorithm: \`.sort()\` is not allowed.
Bubble sort: compare neighbours, swap when they are in the wrong order, repeat.
Selection sort: find the smallest of the rest, swap it to the front.
In levels with a hidden list, \`peek(i)\` reads and \`swap(i, j)\` swaps two positions. The gate opens when the hidden list is sorted.`,
    levels: [
      {
        name: 'Smallest First', goal: 'Submit data.nums (3 numbers) sorted from small to big.', require: [[/\bif\s*\(/, 'Compare with if.']], forbid: [NO_SORT],
        data: r => ({ nums: [r.int(1, 99), r.int(1, 99), r.int(1, 99)] }),
        map: GATE, answer: (d, v) => same(v, [...d.nums].sort((a, b) => a - b)), hint: 'Swap a and b if a > b, then b and c, then a and b again.',
      },
      {
        name: 'Coin Sorting', goal: 'Submit data.coins sorted from big to small.', require: [LOOP], forbid: [NO_SORT],
        data: r => ({ coins: Array.from({ length: 7 }, () => r.int(1, 50)) }),
        map: GATE, answer: (d, v) => same(v, [...d.coins].sort((a, b) => b - a)), hint: 'Copy the array, then bubble sort with > instead of <.',
      },
      {
        name: 'Bubble Corridor', goal: 'Sort the hidden list of 8 with peek and swap (bubble sort). Limit: 200 operations.', require: [LOOP], forbid: [NO_SORT], maxOps: 200,
        data: r => ({ hidden: Array.from({ length: 8 }, () => r.int(1, 99)) }),
        map: GATE, gate: sortedHiddenGate, hint: 'for i, for j < size() - 1 - i: if peek(j) > peek(j + 1) swap(j, j + 1)',
      },
      {
        name: 'Selection Chamber', goal: 'Sort the hidden list of 10 with at most 9 swaps (selection sort).', require: [LOOP], forbid: [NO_SORT], maxSwaps: 9, maxOps: 400,
        data: r => ({ hidden: r.shuffle(Array.from({ length: 10 }, (_, i) => (i + 1) * 7)) }),
        map: GATE, gate: sortedHiddenGate, hint: 'For each position i, find where the smallest of i..end is, then one swap.',
      },
      {
        name: 'Sorting Boss', goal: 'Boss: sort a hidden list of 40 with at most 100 operations in total.', require: [LOOP, ARRAY], forbid: [NO_SORT], maxOps: 100,
        data: r => ({ hidden: Array.from({ length: 40 }, () => r.int(1, 500)) }),
        map: GATE, gate: sortedHiddenGate,
        hint: 'Bubble sort needs far too many operations. Peek everything once into your own array (40), sort that yourself (free), then fix each position with at most one swap.',
      },
    ],
  },
  {
    name: 'Data Structures', concept: 'Organizing information', difficulty: 'Advanced',
    intro: `Pick the right container:
- Stack (last in, first out): \`push\` and \`pop\` on an array.
- Queue (first in, first out): \`push\` to the back, \`shift\` from the front.
- Set: unique values. \`new Set(list).size\`, \`set.has(x)\`, \`set.add(x)\`.
- Map or object: look things up by key. \`const codes = {}; codes["red"] = 42\`.`,
    levels: [
      {
        name: 'Stack Tower', goal: 'Walk data.path to the key, then come back the same way to the flag beside your start.', require: [[/\.pop\(/, 'Use a stack: push each move, pop to go back.']],
        data: r => ({ path: Array.from({ length: 9 }, () => r.pick(['right', 'down'])) }),
        map: d => {
          const rows = carve([['right', 1], ...d.path.map(p => [p, 1])]).map(r => [...r])
          const [px, py] = find(rows, 'P'), [fx, fy] = find(rows, 'F')
          rows[py][px] = 'F'; rows[py][px + 1] = 'P'; rows[fy][fx] = 'K'
          return rows.map(r => r.join(''))
        },
        check: s => s.items.includes('key') || 'Bring the key back.',
        hint: 'const back = { right: "left", down: "up" }; push each step; then pop them and move(back[step]); then left().',
      },
      {
        name: 'Queue Bridge', goal: 'Each person in data.queue needs some turns to cross. Serve the front one turn; if they need more, they go to the back. Submit the names in the order they finish.',
        require: [[/\.shift\(/, 'Use a queue: shift() takes from the front.']],
        data: r => ({ queue: r.shuffle(NAMES).slice(0, 5).map(name => ({ name, turns: r.int(1, 4) })) }),
        map: GATE,
        answer: (d, v) => {
          const q = d.queue.map(p => ({ ...p })), out = []
          while (q.length) { const p = q.shift(); if (--p.turns > 0) q.push(p); else out.push(p.name) }
          return same(v, out)
        },
        hint: 'while (queue.length) { const p = queue.shift(); p.turns--; if (p.turns > 0) queue.push(p) else done.push(p.name) }',
      },
      {
        name: 'Duplicate Detector', goal: 'Submit how many different words data.items holds.',
        data: r => ({ items: Array.from({ length: 16 }, () => r.pick(WORDS)) }),
        map: GATE, answer: (d, v) => v === new Set(d.items).size, hint: 'new Set(data.items).size',
      },
      {
        name: 'Key Registry', goal: 'data.registry pairs door colours with codes. Submit the codes for the colours in data.ask, in order.',
        data: r => {
          const colors = r.shuffle(['red', 'blue', 'green', 'gold', 'black', 'white'])
          return { registry: colors.map(color => ({ color, code: String(r.int(100, 999)) })), ask: r.shuffle(colors).slice(0, 4) }
        },
        map: GATE, answer: (d, v) => same(v, d.ask.map(c => d.registry.find(e => e.color === c).code)),
        hint: 'Build an object: codes[entry.color] = entry.code. Then data.ask.map(c => codes[c]).',
      },
      {
        name: 'Data Structure Dungeon', goal: 'Boss: walk data.route around the room. Submit how many different tiles you stood on (start included). Then walk back to the start and out through the gate.',
        require: [[/\bSet\b/, 'Count the tiles with a Set.'], [/\.pop\(/, 'Walk back with a stack.']],
        data: r => {
          const D = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }
          let x = 1, y = 3
          const route = [], seen = new Set(['1,3'])
          while (route.length < 18) {
            const d = r.pick(Object.keys(D)), nx = x + D[d][0], ny = y + D[d][1]
            if (nx < 0 || nx > 8 || ny < 0 || ny > 6) continue
            x = nx; y = ny; route.push(d); seen.add(`${x},${y}`)
          }
          return { route, tiles: seen.size }
        },
        // the route stays inside the 9x7 middle; crates and spikes frame it
        map: () => [
          '##R..T.R.T.R',
          ...Array.from({ length: 7 }, (_, y) => (y === 3 ? 'FG.P' + '.'.repeat(7) : '##' + '.'.repeat(9)) + '.R..R.R'[y]),
          '##RR.T...TRR',
        ],
        answer: (d, v) => v === d.tiles,
        hint: 'Keep position x, y yourself (or use position()), add `${x},${y}` to a Set each step. Push moves, pop them back, then left(3).',
      },
    ],
  },
  {
    name: 'Graphs & Pathfinding', concept: 'Nodes, edges, and paths', difficulty: 'Advanced',
    intro: `A graph is nodes joined by edges. A grid map is a graph too: each open tile links to its open neighbours.
- DFS goes deep first (a stack or recursion).
- BFS goes level by level (a queue) and finds the shortest route.
\`\`\`
const queue = [[sx, sy]], seen = new Set([sx + "," + sy])
while (queue.length) {
  const [x, y] = queue.shift()
  // add each open, unseen neighbour to the queue, remember where it came from
}
\`\`\`
Some levels limit your steps to the shortest route, so you must plan before you move.`,
    levels: [
      {
        name: 'Connected Rooms', goal: 'data.graph lists the neighbours of each room. Submit a route from "A" to "F", like ["A","C","F"].',
        data: r => ({ graph: graph(r, false) }),
        map: GATE, answer: (d, v) => Array.isArray(v) && v[0] === 'A' && v.at(-1) === 'F' && v.every((n, i) => i === 0 || d.graph[v[i - 1]]?.includes(n)),
        hint: 'BFS from "A": a queue of paths. Stop when a path ends at "F".',
      },
      {
        name: 'Maze Explorer', goal: 'A new maze every run, and you may only take the steps of the true route. Plan it with map() and DFS, then walk it.',
        map: (d, r) => maze(r, 7, 6), require: [/map\(\)/, 'Plan with map().'],
        steps: rows => shortest(rows, find(rows, 'P'), find(rows, 'F')).length - 1,
        hint: 'Find the route on the map first (DFS or BFS), as a list of directions. Then move along it.',
      },
      {
        name: 'Shortest Route', goal: 'Rocks are scattered at random. Reach the flag in the fewest possible steps.', require: [/map\(\)/, 'Plan with map().'],
        map: (d, r) => field(r, 15, 11, 0.3), steps: rows => shortest(rows, find(rows, 'P'), find(rows, 'F')).length - 1,
        hint: 'BFS from your position over map(). Keep where each tile came from, then walk the route back from the flag.',
      },
      {
        name: 'Weighted Path', goal: 'data.edges lists [from, to, cost] roads (both ways). Submit the cheapest total cost from "A" to "F".',
        data: r => ({ edges: graph(r, true) }),
        map: GATE, answer: (d, v) => v === dijkstra(d.edges, 'A', 'F'),
        hint: 'Dijkstra: keep the best known cost of each room; always expand the cheapest unfinished room.',
      },
      {
        name: 'Pathfinding Boss', goal: 'Boss: get the key, open the door in the wall, reach the flag. Steps are limited to the shortest possible trip.', require: [/map\(\)/, 'Plan with map().'],
        map: (d, r) => {
          for (;;) {
            const left = field(r, 9, 11, 0.25).map(row => row.replace('F', '.'))
            const doorY = r.int(1, 9)
            let rows = left.map((row, y) => row + (y === doorY ? 'D' : '#') + (y === 10 ? '....F' : '.....'))
            rows = scatter(rows, r, 'K', 1, '.', ['0,0', ...Array.from({ length: 11 }, (_, y) => Array.from({ length: 6 }, (_, x) => `${x + 9},${y}`)).flat()])
            const k = find(rows, 'K')
            if (k && shortest(rows, [0, 0], k) && shortest(rows.map(row => row.replace('D', '.')), k, find(rows, 'F'))) return rows
          }
        },
        steps: rows => {
          const k = find(rows, 'K')
          return shortest(rows, find(rows, 'P'), k).length - 1 + shortest(rows.map(row => row.replace('D', '.')), k, find(rows, 'F')).length - 1
        },
        hint: 'BFS to the key. Then BFS to the flag treating the door as open: walk until the door is next to you, open(), go on.',
      },
    ],
  },
]
