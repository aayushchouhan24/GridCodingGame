// Worlds 6-10: core logic. Functions, arrays, strings, advanced conditions, debugging.
import { carve, VAR, IF, LOOP, FUNC, ARRAY, NO_NUMBER_MOVES, same } from './helpers.js'

const GATE = ['P.G.F'] // submit the right answer, then right(4)
const WORDS = ['apple', 'river', 'stone', 'cloud', 'tiger', 'pixel', 'ocean', 'lemon', 'robot', 'flame', 'maple', 'comet']
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const TWO_FUNCS = [{ test: c => (c.match(/function\s+\w+|=>/g) || []).length >= 2 }, 'Write two functions.']
const NESTED_IF = [/\bif\s*\([^]*?\{[^}]*\bif\s*\(/, 'Put an if inside another if.']

// Stairs going right/down with the given lengths; a gate and the flag after the last part
const stepsWithGate = steps => carve([...steps.map((n, i) => [i % 2 ? 'down' : 'right', n]), [steps.length % 2 ? 'down' : 'right', 2]], { items: { '-2': 'G' } })

export default [
  {
    name: 'Functions', concept: 'Reusable code', difficulty: 'Intermediate',
    intro: `A function is a named piece of code you can run many times.
\`\`\`
function hop() {
  up()
  right(2)
  down()
}
hop()   // runs the 3 lines
hop()   // and again
\`\`\`
A parameter passes a value in: \`function u(depth) { down(depth) ... }\` then \`u(3)\`.`,
    levels: [
      {
        name: 'Create an Action', goal: 'Jump over the 3 rocks. Write hop() once and call it 3 times.', require: [FUNC],
        map: carve(Array.from({ length: 3 }, () => [['up', 1], ['right', 2], ['down', 1], ['right', 1]]).flat()),
        hint: 'function hop() { up(); right(2); down(); right() }',
      },
      {
        name: 'Coin Collector', goal: 'Each pocket below hides a coin. Write collect() and use it for all 4.', require: [FUNC],
        map: ['P............F', '##.##.##.##.##', '##C##C##C##C##'],
        check: s => s.coins === 4 || `You have ${s.coins} of 4 coins.`,
        hint: 'function collect() { down(2); up(2) }',
      },
      {
        name: 'Function Parameters', goal: 'Four U-turns of depth 2, 4, 3 and 5. One function with a parameter. Limit: 10 lines.', maxLines: 10, require: [FUNC],
        map: carve([2, 4, 3, 5].flatMap(h => [['down', h], ['right', 2], ['up', h], ['right', 2]])),
        hint: 'function u(depth) { down(depth); right(2); up(depth); right(2) }',
      },
      {
        name: 'Multiple Actions', goal: 'Stairs, a bridge of 3, stairs, a bridge of 5, stairs. Two functions. Limit: 12 lines.', maxLines: 12, require: [TWO_FUNCS],
        map: carve([['right', 1], ['down', 1], ['right', 1], ['down', 1], ['right', 3], ['right', 1], ['down', 1], ['right', 1], ['down', 1], ['right', 5], ['right', 1], ['down', 1], ['right', 1], ['down', 1]]),
        hint: 'function stairs() { ... } and function bridge(n) { right(n) }',
      },
      {
        name: 'Function Dungeon', goal: 'Boss: 5 pockets of random depth, a coin at each bottom. Limit: 12 lines.', maxLines: 12, require: [FUNC, LOOP],
        data: r => ({ depths: Array.from({ length: 5 }, () => r.int(1, 5)) }),
        map: d => {
          const rows = ['P' + '.'.repeat(11) + 'F']
          for (let y = 1; y <= 5; y++) rows.push([...Array(13)].map((_, x) => {
            const k = x / 2 - 1
            return x % 2 === 0 && k >= 0 && k < 5 && y <= d.depths[k] ? (y === d.depths[k] ? 'C' : '.') : '#'
          }).join(''))
          return rows
        },
        forbid: [[/data\./, 'Measure each pocket with isBlocked("down").']],
        check: s => s.coins === 5 || `You have ${s.coins} of 5 coins.`,
        hint: 'function explore() { let d = 0; while (!isBlocked("down")) { down(); d++ } up(d) }',
      },
    ],
  },
  {
    name: 'Arrays', concept: 'Collections', difficulty: 'Intermediate',
    intro: `An array holds a list of values, in order.
\`\`\`
const steps = [3, 1, 4]
steps[0]          // 3: positions start at 0
steps.length      // 3
steps.push(5)     // add to the end
for (const s of steps) { print(s) }
\`\`\`
\`inventory()\` is an array of what you carry. \`data\` often holds arrays now.`,
    levels: [
      {
        name: 'Inventory', goal: 'Pick up the keys, then submit how many are in your inventory.',
        learn: '`inventory()` returns an array. Its `.length` is how many items it has.',
        data: r => ({ keys: r.int(2, 6) }),
        map: d => { const road = [...'.'.repeat(10)]; r10(d.keys).forEach(i => { road[i] = 'K' }); return ['P' + road.join('') + 'G.F'] },
        answer: (d, v) => v === d.keys, forbid: [[/submit\(\s*\d/, 'Submit inventory().length, not a number.']],
        hint: 'right(10), then submit(inventory().length), then right(3).',
      },
      {
        name: 'Index Key', goal: 'data.codes is an array of codes. Submit the one at position data.pick.',
        data: r => ({ codes: r.shuffle(WORDS).slice(0, 6), pick: r.int(0, 5) }),
        map: GATE, answer: (d, v) => v === d.codes[d.pick],
        hint: 'submit(data.codes[data.pick])',
      },
      {
        name: 'Item Trail', goal: 'data.trail lists every move, in order. Follow it with a loop.', require: [LOOP],
        data: r => ({ trail: Array.from({ length: 16 }, () => r.pick(['right', 'right', 'down'])) }),
        map: d => carve(d.trail.map(t => [t, 1])),
        forbid: [[/\b(right|left|up|down)\(/, 'Use move(step) inside a loop over data.trail.']],
        hint: 'for (const step of data.trail) { move(step) }',
      },
      {
        name: 'Find the Key', goal: 'One box in data.boxes holds "key". Submit its position.', require: [LOOP],
        data: r => { const boxes = Array.from({ length: 10 }, () => r.pick(['rock', 'coin', 'leaf', 'shell'])); boxes[r.int(0, 9)] = 'key'; return { boxes } },
        map: GATE, answer: (d, v) => v === d.boxes.indexOf('key'),
        forbid: [[/indexOf|findIndex/, 'Search with a loop this time, not indexOf.']],
        hint: 'for (let i = 0; i < data.boxes.length; i++) { if (data.boxes[i] === "key") ... }',
      },
      {
        name: 'Inventory Boss', goal: 'Boss: walk data.steps (right, down, right...), submit the total of all steps, then go through the gate.', require: [LOOP, ARRAY],
        data: r => ({ steps: Array.from({ length: r.int(4, 7) }, () => r.int(1, 4)) }),
        map: d => stepsWithGate(d.steps),
        answer: (d, v) => v === d.steps.reduce((a, b) => a + b, 0),
        forbid: [NO_NUMBER_MOVES],
        hint: 'let total = 0; loop: even positions go right, odd go down; total += step. After submit, take 2 more steps in the next direction.',
      },
    ],
  },
  {
    name: 'Strings', concept: 'Text manipulation', difficulty: 'Intermediate',
    intro: `A string is text in quotes.
\`\`\`
const word = "pixel"
word.length          // 5
word[0]              // "p"
word.toUpperCase()   // "PIXEL"
word === "pixel"     // true
"a" + "b"            // "ab"
word.split("")       // ["p","i","x","e","l"]
\`\`\``,
    levels: [
      {
        name: 'Secret Password', goal: 'The gate opens for the password: open sesame', map: GATE,
        answer: (d, v) => v === 'open sesame', hint: 'submit("open sesame"), then right(4). Quotes make it a string.',
      },
      {
        name: 'Code Check', goal: 'If data.guess equals data.code, the upper path is safe. If not, the lower one is.', require: [IF],
        data: r => { const code = r.pick(WORDS); return { code, guess: r.chance(0.5) ? code : r.pick(WORDS.filter(w => w !== code)) } },
        map: d => { const ok = d.guess === d.code; return [ok ? '.....' : '..T..', 'PRRRF', ok ? '..T..' : '.....'] },
        hint: 'if (data.guess === data.code) { up(); right(4); down() } else { ... }',
      },
      {
        name: 'Hidden Message', goal: 'data.text hides one *. Submit its position.',
        data: r => { const t = Array.from({ length: 14 }, () => r.pick([...LETTERS])); t[r.int(0, 13)] = '*'; return { text: t.join('') } },
        map: GATE, answer: (d, v) => v === d.text.indexOf('*'),
        hint: 'Loop over the letters, or use data.text.indexOf("*").',
      },
      {
        name: 'Decode the Path', goal: 'data.code is the route: R is right, D is down, U is up.', require: [LOOP],
        data: r => {
          let code = '', y = 0
          for (let i = 0; i < 18; i++) {
            const c = r.pick(y > 0 && !code.endsWith('D') ? ['R', 'R', 'D', 'U'] : ['R', 'R', 'D'])
            code += c; y += c === 'D' ? 1 : c === 'U' ? -1 : 0
          }
          return { code }
        },
        map: d => carve([...d.code].map(c => [{ R: 'right', D: 'down', U: 'up' }[c], 1])),
        hint: 'for (const c of data.code) { if (c === "R") right(); ... }',
      },
      {
        name: 'Password Dungeon', goal: 'Boss: data.route is like "R3D2R1": a letter, then a number. Walk it. The password is each word of data.parts reversed, joined with "-".',
        require: [LOOP],
        data: r => {
          const route = Array.from({ length: 6 }, (_, i) => (i % 2 ? 'D' : 'R') + r.int(1, 3)).join('')
          return { route, parts: r.shuffle(WORDS).slice(0, 3).map(w => [...w].reverse().join('')) }
        },
        map: d => {
          const moves = d.route.match(/[RD]\d/g).map(p => [p[0] === 'R' ? 'right' : 'down', +p[1]])
          return carve([...moves, ['right', 2]], { items: { '-2': 'G' }, traps: true })
        },
        answer: (d, v) => v === d.parts.map(p => [...p].reverse().join('')).join('-'),
        hint: 'Read the route two characters at a time: data.route[i] is the letter, Number(data.route[i + 1]) the count.',
      },
    ],
  },
  {
    name: 'Advanced Conditions', concept: 'Compound and nested logic', difficulty: 'Intermediate',
    intro: `Combine conditions:
\`\`\`
if (a > 5 && b > 5) { }   // && : both must be true
if (a > 5 || b > 5) { }   // || : at least one
if (!isBlocked("up")) { } // ! : not
\`\`\`
An \`if\` can sit inside another \`if\`.
Switches: \`press()\` flips the switch you stand on, \`switchOn()\` says if it is on. \`here()\` names the tile under you.`,
    levels: [
      {
        name: 'Double Lock', goal: 'The gate opens when both switches are on. Some start on already: pressing them would turn them off.', require: [IF],
        data: r => ({ switches: [r.chance(0.5), r.chance(0.5)] }),
        map: ['PS.S.G.F'],
        hint: 'right(1); if (!switchOn()) press(); right(2); same again; then right(4).',
      },
      {
        name: 'AND Gate', goal: 'The upper path is safe only when data.a AND data.b are both true.', require: [/&&/, 'Use && to combine the two values.'],
        data: r => ({ a: r.chance(0.6), b: r.chance(0.6) }),
        map: d => { const ok = d.a && d.b; return [ok ? '.....' : '..T..', 'PRRRF', ok ? '..T..' : '.....'] },
        hint: 'if (data.a && data.b) { up(); right(4); down() } else { down(); right(4); up() }',
      },
      {
        name: 'OR Gate', goal: 'The upper path is safe when data.x > 5 OR data.y > 5.', require: [/\|\|/, 'Use || to combine the two tests.'],
        data: r => ({ x: r.int(1, 9), y: r.int(1, 9) }),
        map: d => { const ok = d.x > 5 || d.y > 5; return [ok ? '.....' : '..T..', 'PRRRF', ok ? '..T..' : '.....'] },
        hint: 'if (data.x > 5 || data.y > 5) { ... }',
      },
      {
        name: 'Nested Dungeon', goal: 'If data.a > 5: take the top lane when data.b > 5, else the middle. Otherwise take the bottom lane.', require: [NESTED_IF],
        data: r => ({ a: r.int(1, 10), b: r.int(1, 10) }),
        map: d => {
          const lane = d.a > 5 ? (d.b > 5 ? 0 : 1) : 2
          const row = i => i === lane ? '.......' : '...T...'
          return [row(0), '.#####.', 'P' + row(1).slice(1, 6) + 'F', '.#####.', row(2)]
        },
        hint: 'Top: up(2); right(6); down(2). Middle: right(6). Bottom: down(2); right(6); up(2).',
      },
      {
        name: 'Logic Core', goal: 'Boss: a random corridor. Go over rocks and traps (up, right 2, down), turn every switch on, collect the coins. The gate opens when all switches are on.',
        require: [LOOP, [/&&|\|\|/, 'Combine your tests with && or ||.']],
        data: r => {
          const len = 16, mid = Array(len).fill('.')
          for (let x = 2; x < len - 2; x += r.int(3, 4)) mid[x] = r.pick(['R', 'T', 'S', 'S', 'C'])
          const switches = mid.filter(c => c === 'S').map(() => r.chance(0.5))
          return { mid: mid.join(''), switches }
        },
        map: d => {
          const top = [...d.mid].map((c, x) => (d.mid[x - 1] === 'R' || d.mid[x - 1] === 'T' || c === 'R' || c === 'T' || d.mid[x + 1] === 'R' || d.mid[x + 1] === 'T') ? '.' : '#')
          return [top.join('') + '###', 'P' + d.mid.slice(1) + 'G.F']
        },
        gate: s => Object.values(s.switches).every(Boolean),
        check: (s, d) => s.coins === [...d.mid].filter(c => c === 'C').length || 'Collect every coin on the way.',
        hint: 'Loop until the flag: look("right"); if it is "rock" or "trap", go over it. After each step, if here() is "switch" and it is off, press().',
      },
    ],
  },
  {
    name: 'Debugging', concept: 'Detecting and fixing errors', difficulty: 'Intermediate',
    intro: `Every program here is broken. Run it, read the error or watch where it goes wrong, then fix it.
Good habits:
- Read the error message and its line number.
- \`print(value)\` shows what a variable really holds.
- Check types: \`"3"\` is text, \`3\` is a number.`,
    levels: [
      {
        name: 'Broken Step', goal: 'This route is off by one somewhere. Fix it.',
        map: carve([['right', 4], ['down', 2], ['left', 1], ['down', 2]]),
        starter: 'right(3)\ndown(2)\nleft(1)\ndown(2)\n', hint: 'Count the first straight part again.',
      },
      {
        name: 'Wrong Variable', goal: 'The variable has the wrong type. Read the error.', require: [VAR],
        map: carve([['right', 3], ['down', 4]], { traps: true }),
        starter: 'let steps = "3"\nright(steps)\ndown(steps + 1)\n', hint: '"3" is a string. 3 is a number. And "3" + 1 is "31".',
      },
      {
        name: 'Endless Loop', goal: 'This loop never stops. Fix it.', require: [LOOP],
        map: ['P.....F'],
        starter: 'let i = 0\nwhile (i < 6) {\n  right()\n}\n', hint: 'Nothing changes i inside the loop.',
      },
      {
        name: 'Broken Function', goal: 'The function climbs back up one tile too few.', require: [FUNC],
        map: carve([2, 3, 4].flatMap(h => [['down', h], ['right', 2], ['up', h], ['right', 2]])),
        starter: 'function u(h) {\n  down(h)\n  right(2)\n  up(h - 1)\n  right(2)\n}\nu(2)\nu(3)\nu(4)\n',
        hint: 'Down h, so up h too.',
      },
      {
        name: 'System Repair', goal: 'Boss: this program should walk data.steps (right, down, right...) and submit their total. It has 3 bugs.',
        data: r => ({ steps: Array.from({ length: r.int(4, 6) }, () => r.int(1, 4)) }),
        map: d => stepsWithGate(d.steps),
        answer: (d, v) => v === d.steps.reduce((a, b) => a + b, 0),
        starter: `const steps = data.steps
let total = 0
for (let i = 1; i < steps.length; i++) {
  if (i % 2 = 0) {
    right(steps[i])
  } else {
    down(steps[i])
  }
  total += steps[i]
}
submit(total + 1)
move(steps.length % 2 ? "down" : "right", 2)
`,
        hint: 'Look at where the loop starts, at = versus ===, and at what is submitted.',
      },
    ],
  },
]

// Distinct random positions 0..9 for keys on the Inventory road (needs a seeded rng, so it is made from count only)
function r10(n) { return [1, 3, 5, 7, 9, 2, 4, 6, 8, 0].slice(0, n) }
