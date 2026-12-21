// Reference solutions, one per level id. Used by scripts/test-levels.mjs and by the Solution button (loaded on demand).
const BFS = `
function route(m, from, to, blocked) {
  const D = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }
  const key = (x, y) => x + "," + y
  const prev = new Map([[key(...from), null]]), q = [from]
  while (q.length) {
    const [x, y] = q.shift()
    if (x === to[0] && y === to[1]) break
    for (const [d, [dx, dy]] of Object.entries(D)) {
      const nx = x + dx, ny = y + dy, c = m[ny]?.[nx]
      if (c === undefined || blocked.includes(c) || prev.has(key(nx, ny))) continue
      prev.set(key(nx, ny), [x, y, d]); q.push([nx, ny])
    }
  }
  if (!prev.has(key(...to))) return null
  const dirs = []
  for (let k = key(...to); prev.get(k); ) { const [x, y, d] = prev.get(k); dirs.unshift(d); k = key(x, y) }
  return dirs
}
function findChar(m, ch) { for (let y = 0; y < m.length; y++) { const x = m[y].indexOf(ch); if (x >= 0) return [x, y] } }
`
const MAZE = `
const back = { right: "left", left: "right", up: "down", down: "up" }
function solve(from) {
  if (atFlag()) return true
  for (const d of ["right", "down", "left", "up"]) {
    if (d === from || isBlocked(d)) continue
    move(d)
    if (solve(back[d])) return true
    move(back[d])
  }
  return false
}
solve(null)`
const FORKS = `if (isBlocked("up")) { down(); right(w); up() } else { up(); right(w); down() }\nright(w)\n`
const WALKER = `
while (!atFlag()) {
  const next = look("right")
  if (next === "rock" || next === "trap") { up(); right(2); down() }
  else if (next === "door") open()
  else if (next === "light" && isBlocked("right")) wait()
  else right()
  if (here() === "switch" && !switchOn()) press()
}`
const DIJKSTRA = to => `
const dist = { A: 0 }, prev = {}, done = new Set()
while (true) {
  const open = Object.keys(dist).filter(n => !done.has(n))
  const n = open.reduce((a, b) => dist[a] <= dist[b] ? a : b)
  if (n === "${to}") break
  done.add(n)
  for (const [a, b, c] of data.edges) {
    const other = a === n ? b : b === n ? a : null
    if (other && !(dist[other] <= dist[n] + c)) { dist[other] = dist[n] + c; prev[other] = n }
  }
}
const path = ["${to}"]
while (path[0] !== "A") path.unshift(prev[path[0]])
`

export default {
  '1-1': 'right(3)',
  '1-2': 'down(5)',
  '1-3': 'right(3)\ndown(3)',
  '1-4': 'right(2)\ndown(2)\nright(3)\ndown(2)\nright(1)',
  '1-5': 'right(2)\ndown(2)\nleft(2)\ndown(2)\nright(4)\nup(4)\nright(3)\ndown(2)\nright(3)\ndown(2)',
  '2-1': 'let steps = 8\nright(steps)',
  '2-2': 'let n = 3\nright(n)\ndown(n)\nright(n)\ndown(n)\nright(n)',
  '2-3': 'let n = 2\nright(n)\nn = n + 1\ndown(n)\nn = n + 1\nright(n)\nn++\ndown(n)\nn++\nright(n)',
  '2-4': 'let keys = 0\nright(2)\nkeys = keys + 1\nright(3)\nkeys = keys + 1\nright(2)\nkeys = keys + 1\nsubmit(keys)\nright(3)',
  '2-5': 'let e = energy()\nprint(e)\nright(3)\nup(2)\ndown(2)\nright(10)',
  '3-1': 'right(data.a + data.b)',
  '3-2': 'right(data.total - data.broken)',
  '3-3': 'down(data.planks * data.width)',
  '3-4': 'right(data.n % 6)',
  '3-5': 'const { a, b, c } = data\nright(a * b)\ndown(a + b)\nleft(a * b - c)\ndown(c * 2)',
  '4-1': 'right(2)\nif (inventory().includes("key")) { open(); right(3) } else { left(2); down(2); right(5); up(2) }',
  '4-2': 'if (data.color === "red") { up(); right(4); down() } else { down(); right(4); up() }',
  '4-3': 'if (energy() < 5) { down(2); up(2) }\nright(5)',
  '4-4': 'if (isBlocked("up")) { down(); right(4); up() } else { up(); right(4); down() }',
  '4-5': 'let w = 2\n' + FORKS.repeat(3),
  '5-1': 'for (let i = 0; i < 8; i++) {\n  right(); down()\n}',
  '5-2': 'while (!atFlag()) {\n  right(2)\n  down()\n}',
  '5-3': 'for (let i = 1; i <= 5; i++) {\n  right(i)\n  down()\n}',
  '5-4': 'while (!atFlag()) {\n  right(); up(); right(2); down(); right()\n}',
  '5-5': 'let dir = "right"\nwhile (!atFlag()) {\n  if (!isBlocked(dir)) move(dir)\n  else {\n    down(2)\n    dir = dir === "right" ? "left" : "right"\n  }\n}',
  '6-1': 'function hop() { up(); right(2); down(); right() }\nhop()\nhop()\nhop()',
  '6-2': 'function collect() { down(2); up(2) }\nright(2)\ncollect()\nright(3)\ncollect()\nright(3)\ncollect()\nright(3)\ncollect()\nright(2)',
  '6-3': 'function u(d) { down(d); right(2); up(d); right(2) }\nu(2)\nu(4)\nu(3)\nu(5)',
  '6-4': 'function stairs() { right(); down(); right(); down() }\nfunction bridge(n) { right(n) }\nstairs()\nbridge(3)\nstairs()\nbridge(5)\nstairs()',
  '6-5': 'function explore() {\n  let d = 0\n  while (!isBlocked("down")) { down(); d++ }\n  up(d)\n}\nwhile (!atFlag()) {\n  right()\n  if (!isBlocked("down")) explore()\n}',
  '7-1': 'right(10)\nsubmit(inventory().length)\nright(3)',
  '7-2': 'submit(data.codes[data.pick])\nright(4)',
  '7-3': 'for (const step of data.trail) { move(step) }',
  '7-4': 'let at = -1\nfor (let i = 0; i < data.boxes.length; i++) { if (data.boxes[i] === "key") at = i }\nsubmit(at)\nright(4)',
  '7-5': 'const steps = data.steps\nlet total = 0\nfor (let i = 0; i < steps.length; i++) {\n  move(i % 2 === 0 ? "right" : "down", steps[i])\n  total += steps[i]\n}\nsubmit(total)\nmove(steps.length % 2 ? "down" : "right", 2)',
  '8-1': 'right()\nsubmit("open sesame")\nright(3)',
  '8-2': 'if (data.guess === data.code) { up(); right(4); down() } else { down(); right(4); up() }',
  '8-3': 'submit(data.text.indexOf("*"))\nright(4)',
  '8-4': 'for (const c of data.code) {\n  if (c === "R") right()\n  if (c === "D") down()\n  if (c === "U") up()\n}',
  '8-5': 'const r = data.route\nfor (let i = 0; i < r.length; i += 2) move(r[i] === "R" ? "right" : "down", Number(r[i + 1]))\nsubmit(data.parts.map(p => p.split("").reverse().join("")).join("-"))\nright(2)',
  '9-1': 'right()\nif (!switchOn()) press()\nright(2)\nif (!switchOn()) press()\nright(4)',
  '9-2': 'if (data.a && data.b) { up(); right(4); down() } else { down(); right(4); up() }',
  '9-3': 'if (data.x > 5 || data.y > 5) { up(); right(4); down() } else { down(); right(4); up() }',
  '9-4': 'if (data.a > 5) {\n  if (data.b > 5) { up(2); right(6); down(2) } else { right(6) }\n} else { down(2); right(6); up(2) }',
  '9-5': WALKER,
  '10-1': 'right(4)\ndown(2)\nleft(1)\ndown(2)',
  '10-2': 'let steps = 3\nright(steps)\ndown(steps + 1)',
  '10-3': 'let i = 0\nwhile (i < 6) {\n  right()\n  i++\n}',
  '10-4': 'function u(h) { down(h); right(2); up(h); right(2) }\nu(2)\nu(3)\nu(4)',
  '10-5': 'const steps = data.steps\nlet total = 0\nfor (let i = 0; i < steps.length; i++) {\n  if (i % 2 === 0) right(steps[i])\n  else down(steps[i])\n  total += steps[i]\n}\nsubmit(total)\nmove(steps.length % 2 ? "down" : "right", 2)',
  '11-1': 'function walk(n) { if (n === 0) return; right(); walk(n - 1) }\nwalk(data.n)',
  '11-2': 'function climb() { if (atFlag()) return; up(); right(); climb() }\nclimb()',
  '11-3': 'function go() { if (atFlag()) return; down(2); right(2); up(2); right(2); go() }\ngo()',
  '11-4': 'function walk(n) {\n  if (n === 0) return\n  right()\n  walk(n - 1)\n}\nwalk(data.n)',
  '11-5': MAZE,
  '12-1': 'for (let i = 0; i < size(); i++) { if (peek(i) === 1) { submit(i); break } }\nright(4)',
  '12-2': 'for (let i = 0; i < size(); i++) { if (peek(i) === data.target) { submit(i); break } }\nright(4)',
  '12-3': 'let lo = 0, hi = size() - 1\nwhile (lo <= hi) {\n  const mid = Math.floor((lo + hi) / 2), v = peek(mid)\n  if (v === data.target) { submit(mid); break }\n  if (v < data.target) lo = mid + 1; else hi = mid - 1\n}\nright(4)',
  '12-4': 'const m = map()\nlet cx = 0, cy = 0\nfor (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) if (m[y][x] === "C") { cx = x; cy = y }\nright(cx - 1); down(cy); right(1); up(1); right(12 - cx); up(cy - 1)',
  '12-5': 'let lo = 0, hi = size() - 1, ans = size()\nwhile (lo <= hi) {\n  const mid = Math.floor((lo + hi) / 2)\n  if (peek(mid) >= data.target) { ans = mid; hi = mid - 1 } else lo = mid + 1\n}\nsubmit(ans)\nright(4)',
  '13-1': 'let [a, b, c] = data.nums\nif (a > b) [a, b] = [b, a]\nif (b > c) [b, c] = [c, b]\nif (a > b) [a, b] = [b, a]\nsubmit([a, b, c])\nright(4)',
  '13-2': 'const c = [...data.coins]\nfor (let i = 0; i < c.length; i++) for (let j = 0; j < c.length - 1 - i; j++) if (c[j] < c[j + 1]) [c[j], c[j + 1]] = [c[j + 1], c[j]]\nsubmit(c)\nright(4)',
  '13-3': 'const n = size()\nfor (let i = 0; i < n; i++) for (let j = 0; j < n - 1 - i; j++) if (peek(j) > peek(j + 1)) swap(j, j + 1)\nright(4)',
  '13-4': 'const n = size()\nfor (let i = 0; i < n - 1; i++) {\n  let m = i, mv = peek(i)\n  for (let j = i + 1; j < n; j++) { const v = peek(j); if (v < mv) { m = j; mv = v } }\n  if (m !== i) swap(i, m)\n}\nright(4)',
  '13-5': 'const n = size(), a = []\nfor (let i = 0; i < n; i++) a.push(peek(i))\nconst s = [...a]\nfor (let i = 1; i < n; i++) { const v = s[i]; let j = i - 1; while (j >= 0 && s[j] > v) { s[j + 1] = s[j]; j-- } s[j + 1] = v }\nfor (let i = 0; i < n; i++) {\n  if (a[i] === s[i]) continue\n  let j = i + 1\n  while (a[j] !== s[i]) j++\n  swap(i, j); [a[i], a[j]] = [a[j], a[i]]\n}\nright(4)',
  '14-1': 'const back = { right: "left", down: "up" }, stack = []\nfor (const step of data.path) { move(step); stack.push(step) }\nwhile (stack.length) move(back[stack.pop()])\nleft()',
  '14-2': 'const q = data.queue.map(p => ({ ...p })), done = []\nwhile (q.length) { const p = q.shift(); p.turns--; if (p.turns > 0) q.push(p); else done.push(p.name) }\nsubmit(done)\nright(4)',
  '14-3': 'submit(new Set(data.items).size)\nright(4)',
  '14-4': 'const codes = {}\nfor (const e of data.registry) codes[e.color] = e.code\nsubmit(data.ask.map(c => codes[c]))\nright(4)',
  '14-5': 'const back = { right: "left", left: "right", up: "down", down: "up" }\nconst seen = new Set(), stack = []\nlet p = position()\nseen.add(p.x + "," + p.y)\nfor (const step of data.route) {\n  move(step); stack.push(step)\n  p = position(); seen.add(p.x + "," + p.y)\n}\nsubmit(seen.size)\nwhile (stack.length) move(back[stack.pop()])\nleft(3)',
  '15-1': 'const q = [["A"]], seen = new Set(["A"])\nlet found\nwhile (q.length) {\n  const path = q.shift(), last = path.at(-1)\n  if (last === "F") { found = path; break }\n  for (const n of data.graph[last]) if (!seen.has(n)) { seen.add(n); q.push([...path, n]) }\n}\nsubmit(found)\nright(4)',
  '15-2': BFS + 'const m = map()\nfor (const d of route(m, findChar(m, "P"), findChar(m, "F"), "#")) move(d)',
  '15-3': BFS + 'const m = map()\nfor (const d of route(m, findChar(m, "P"), findChar(m, "F"), "#R")) move(d)',
  '15-4': DIJKSTRA('F') + 'submit(dist.F)\nright(4)',
  '15-5': BFS + 'const m = map()\nfor (const d of route(m, findChar(m, "P"), findChar(m, "K"), "#RD")) move(d)\nconst m2 = map()\nfor (const d of route(m2, findChar(m2, "P"), findChar(m2, "F"), "#R")) { if (look(d) === "door") open(); move(d) }',
  '16-1': 'const v = data.values\nlet best = 0\nfor (let i = 1; i < 3; i++) if (v[i] > v[best]) best = i\nright(2 + 3 * best); up(); down(); right(8 - 3 * best)',
  '16-2': 'let reach = data.tank, stops = 0, last = 0\nfor (const p of [...data.stations, data.length]) { if (p > reach) { reach = last + data.tank; stops++ } last = p }\nsubmit(stops)\nright(4)',
  '16-3': 'let rest = data.amount, n = 0\nfor (const c of [25, 10, 5, 1]) while (rest >= c) { rest -= c; n++ }\nsubmit(n)\nright(4)',
  '16-4': 'let end = -1, n = 0\nfor (const [s, e] of [...data.meetings].sort((a, b) => a[1] - b[1])) if (s >= end) { n++; end = e }\nsubmit(n)\nright(4)',
  '16-5': 'const best = [0]\nfor (let a = 1; a <= data.amount; a++) best[a] = 1 + Math.min(...[1, 3, 4].filter(c => c <= a).map(c => best[a - c]))\nsubmit(best[data.amount])\nright(4)',
  '17-1': MAZE,
  '17-2': 'function pick(i, sum, chosen) {\n  if (sum === data.target) return chosen\n  if (i === data.nums.length || sum > data.target) return null\n  return pick(i + 1, sum + data.nums[i], [...chosen, i]) || pick(i + 1, sum, chosen)\n}\nsubmit(pick(0, 0, []))\nright(4)',
  '17-3': 'const n = data.lights.length\nfor (let m = 0; m < 1 << n; m++) {\n  const l = [...data.lights], presses = []\n  for (let i = 0; i < n; i++) if (m >> i & 1) { presses.push(i); for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < n) l[j] = !l[j] }\n  if (l.every(Boolean)) { submit(presses); break }\n}\nright(4)',
  '17-4': 'const back = { right: "left", left: "right", up: "down", down: "up" }\nfunction explore(from) {\n  for (const d of ["right", "down", "left", "up"]) {\n    if (d === from || isBlocked(d) || look(d) === "flag") continue\n    move(d); explore(back[d]); move(back[d])\n  }\n}\nexplore("left")\nleft()',
  '17-5': 'const cols = []\nfunction place(row) {\n  if (row === data.n) return true\n  for (let c = 0; c < data.n; c++) {\n    if (cols.some((c2, r2) => c2 === c || Math.abs(c2 - c) === row - r2)) continue\n    cols.push(c)\n    if (place(row + 1)) return true\n    cols.pop()\n  }\n  return false\n}\nplace(0)\nsubmit(cols)\nright(4)',
  '18-1': 'const ways = [1, 1]\nfor (let i = 2; i <= data.n; i++) ways[i] = ways[i - 1] + ways[i - 2]\nsubmit(ways[data.n])\nright(4)',
  '18-2': 'const c = data.cost, b = [c[0], c[1]]\nfor (let i = 2; i < c.length; i++) b[i] = c[i] + Math.min(b[i - 1], b[i - 2])\nsubmit(Math.min(b[c.length - 1], b[c.length - 2]))\nright(4)',
  '18-3': 'const g = data.grid, n = g.length, w = g.map(r => Array(n).fill(0))\nfor (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (g[y][x] === ".") w[y][x] = x === 0 && y === 0 ? 1 : (y ? w[y - 1][x] : 0) + (x ? w[y][x - 1] : 0)\nsubmit(w[n - 1][n - 1])\nconst e = g.map(r => Array(n).fill(false))\nfor (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--) e[y][x] = g[y][x] === "." && ((x === n - 1 && y === n - 1) || (x + 1 < n && e[y][x + 1]) || (y + 1 < n && e[y + 1][x]))\nlet x = 0, y = 0\nwhile (x < n - 1 || y < n - 1) { if (x + 1 < n && e[y][x + 1]) { right(1); x++ } else { down(1); y++ } }\nright(2)',
  '18-4': 'const g = data.grid, b = g.map(r => r.map(() => 0))\nfor (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) b[y][x] = g[y][x] + (x || y ? Math.min(y ? b[y - 1][x] : Infinity, x ? b[y][x - 1] : Infinity) : 0)\nsubmit(b[9][9])\nconst path = []\nlet x = 9, y = 9\nwhile (x || y) { if (y && (!x || b[y - 1][x] <= b[y][x - 1])) { path.push("down"); y-- } else { path.push("right"); x-- } }\nfor (const m of path.reverse()) move(m)\nright(2)',
  '18-5': 'const b = Array(data.capacity + 1).fill(0)\nfor (const it of data.items) for (let c = data.capacity; c >= it.w; c--) b[c] = Math.max(b[c], b[c - it.w] + it.v)\nsubmit(b[data.capacity])\nright(4)',
  '19-1': 'let state = "locked"\nfor (const e of data.events) {\n  if (e === "lock") state = "locked"\n  else if (e === "unlock") state = "unlocked"\n  else state = state === "locked" ? "unlocked" : "locked"\n}\nsubmit(state)\nright(4)',
  '19-2': 'let moving = false, dir = "right"\nfor (const e of data.events) {\n  if (e === "start") moving = true\n  else if (e === "stop") moving = false\n  else if (e === "turn") dir = dir === "right" ? "down" : "right"\n  else if (moving) move(dir)\n}',
  '19-3': 'for (let m = 0; m < 16; m++) {\n  const on = [false, false, false, false], presses = []\n  for (let i = 0; i < 4; i++) if (m >> i & 1) { presses.push(i); for (const l of data.wiring[i]) on[l] = !on[l] }\n  if (on.every(Boolean)) { submit(presses); break }\n}\nright(4)',
  '19-4': 'while (!atFlag()) { if (isBlocked("right")) wait(); else right() }',
  '19-5': WALKER,
  '20-1': BFS + 'for (;;) {\n  const m = map(), me = findChar(m, "P")\n  let best = null\n  m.forEach((row, y) => [...row].forEach((c, x) => { if (c === "C") { const r = route(m, me, [x, y], "#"); if (!best || r.length < best.length) best = r } }))\n  if (!best) break\n  for (const d of best) move(d)\n}\nconst m = map()\nfor (const d of route(m, findChar(m, "P"), findChar(m, "F"), "#")) move(d)',
  '20-2': 'const values = []\nwhile (!atFlag()) {\n  const next = look("right")\n  if (next === "door") open()\n  else if (next === "gate") { submit(values); right() }\n  else {\n    const p = position(), c = map()[p.y][p.x + 1]\n    if (c >= "1" && c <= "9") values.push(Number(c))\n    right()\n  }\n}',
  '20-3': DIJKSTRA('H') + 'submit(path)\nright(4)',
  '20-4': BFS + 'const m = map(), me = findChar(m, "P"), flag = findChar(m, "F"), e0 = energy()\nlet plan\nm.forEach((row, y) => [...row].forEach((c, x) => {\n  if (c !== "E" || plan) return\n  const a = route(m, me, [x, y], "#R"), b = route(m, [x, y], flag, "#R")\n  if (a && b && a.length <= e0 && a.length + b.length <= e0 + 8) plan = [...a, ...b]\n}))\nfor (const d of plan) move(d)',
  '20-5': BFS + 'const m = map()\nfor (const d of route(m, findChar(m, "P"), findChar(m, "K"), "#RDT")) move(d)\nconst m2 = map()\nfor (const d of route(m2, findChar(m2, "P"), findChar(m2, "F"), "#RT")) { if (look(d) === "door") open(); move(d) }',
}
