// Worlds 1-5: foundations. Movement, variables, operators, conditions, loops.
import { carve, VAR, IF, LOOP, NO_NUMBER_MOVES } from './helpers.js'

export default [
  {
    name: 'Basic Movement', concept: 'Sequential execution', difficulty: 'Beginner',
    intro: `Code runs one line at a time, from top to bottom.
Each command moves the player. The number says how many tiles.
\`\`\`
right(3)   // 3 tiles right
down(2)    // then 2 tiles down
\`\`\`
Commands: \`right(n)\` \`left(n)\` \`up(n)\` \`down(n)\`. Walls and crates stop you.`,
    levels: [
      { name: 'First Steps', goal: 'Walk right to the flag.', map: ['R.P..F.R', '........', '.R....R.'], starter: '// Move 3 tiles to the right\n', hint: 'right(3)' },
      { name: 'Straight Path', goal: 'The flag is 5 tiles down.', map: ['##.P.##', 'R.....R', '.##.##.', '.......', 'R.....R', '...F...'], starter: '', hint: 'down(5) moves down 5 tiles.' },
      { name: 'The Turn', goal: 'Go right, then turn down to the flag.', map: ['.P...#', '.##...', '......', 'R...F.', 'RR...R'], hint: 'Two lines: first right, then down.' },
      {
        name: 'Corner Challenge', goal: 'Follow the L-shaped path. Count each part.',
        map: ['.P..#####', 'R...#####', '.......##', '.##....R.', 'R......F.', 'RR..R...R'],
        hint: 'right(2), down(2), then keep counting tiles.',
      },
      {
        name: 'The Maze', goal: 'Boss: reach the flag through the maze. Red spikes are traps.',
        learn: 'Plan the whole route before you run. Walking onto a trap ends the run, so count exactly.',
        map: ['P..#......T', '##.#.##.###', '...#.T.....', '.T##.#####.', '.....#####F'],
        hint: 'The route uses all four directions: right, down, left, down, right, up...',
      },
    ],
  },
  {
    name: 'Variables', concept: 'Storing values', difficulty: 'Beginner',
    intro: `A variable is a named box for a value.
\`\`\`
let steps = 4      // a number
right(steps)       // same as right(4)
steps = steps + 2  // change it: now 6
\`\`\`
\`let\` can change later. \`const\` stays the same.
Values have types: numbers \`4\`, text (strings) \`"hello"\`, booleans \`true\` / \`false\`.`,
    levels: [
      {
        name: 'Number Storage', goal: 'Store the distance in a variable, then move with it.',
        map: ['P.......F'], starter: 'let steps = \n',
        require: [[/\b(let|const)\s+\w+\s*=\s*\d/, 'Store the distance in a variable first: let steps = ...'], [/\bright\(\s*[A-Za-z_$]/, 'Move with your variable: right(steps)']],
        hint: 'let steps = 8\nright(steps)',
      },
      {
        name: 'Variable Path', goal: 'Every part of the stairs has the same length. Use one variable for all moves.',
        map: carve([['right', 3], ['down', 3], ['right', 3], ['down', 3], ['right', 3]]),
        require: [VAR], forbid: [NO_NUMBER_MOVES],
        hint: 'let n = 3, then right(n), down(n)...',
      },
      {
        name: 'Change the Value', goal: 'Each part is 1 tile longer than the last. Change the variable between moves.',
        map: carve([['right', 2], ['down', 3], ['right', 4], ['down', 5], ['right', 6]], { traps: true }),
        require: [VAR, [/\b\w+\s*(\+\+|\+=|=\s*\w+\s*\+)/, 'Change your variable, for example n = n + 1']], forbid: [NO_NUMBER_MOVES],
        hint: 'let n = 2\nright(n)\nn = n + 1\ndown(n)',
      },
      {
        name: 'Key Counter', goal: 'Collect the keys and count them in a variable. submit(count) opens the gate.',
        learn: '`submit(value)` hands in an answer. A correct answer opens the grey gate.',
        map: ['P.K..K.KG.F'], answer: (d, v) => v === 3,
        require: [VAR, [/(\+\+|\+=\s*1|=\s*\w+\s*\+\s*1)/, 'Add 1 to your counter for each key: keys = keys + 1']],
        forbid: [[/inventory\(/, 'Count the keys yourself with a variable.'], [/submit\(\s*\d/, 'Submit your variable, not a number.']],
        starter: 'let keys = 0\n',
        hint: 'right(2)\nkeys = keys + 1\n... then submit(keys) and walk through the gate.',
      },
      {
        name: 'Energy Management', goal: 'Boss: each step costs 1 energy. You start with 11. Grab the blue energy pack (+6) on the way.',
        learn: '`energy()` gives your energy. Keep it in a variable and print it to plan your route: `print(e)`.',
        map: ['###E##########', '###.##########', 'P............F'], energy: 11, pack: 6,
        require: [VAR, [/energy\(\)/, 'Read your energy with energy() and keep it in a variable.']],
        hint: 'The flag is 13 tiles away but you only have 11 energy. The pack is 3 tiles right, 2 up.',
      },
    ],
  },
  {
    name: 'Operators', concept: 'Arithmetic and comparisons', difficulty: 'Beginner',
    intro: `Operators compute new values: \`+ - * / %\`.
\`\`\`
let total = data.a + data.b
right(total * 2)
let rest = 17 % 5   // remainder: 2
\`\`\`
From now on, \`data\` holds numbers that change every run. Your code is also tested on other random versions, so compute, do not count.`,
    levels: [
      {
        name: 'Addition Gate', goal: 'The flag is data.a + data.b tiles away.',
        data: r => ({ a: r.int(2, 8), b: r.int(2, 8) }),
        map: d => ['P' + '.'.repeat(d.a + d.b - 1) + 'F' + '.'.repeat(17 - d.a - d.b)],
        forbid: [NO_NUMBER_MOVES], starter: 'print(data.a, data.b)\n', hint: 'right(data.a + data.b)',
      },
      {
        name: 'Subtraction Trap', goal: 'The bridge has data.total tiles. The last data.broken are traps. Stop on the flag.',
        data: r => ({ total: r.int(9, 16), broken: r.int(2, 5) }),
        map: d => ['P' + '.'.repeat(d.total - d.broken - 1) + 'F' + 'T'.repeat(d.broken)],
        forbid: [NO_NUMBER_MOVES], hint: 'right(data.total - data.broken)',
      },
      {
        name: 'Multiplication Bridge', goal: 'The bridge is data.planks planks of data.width tiles. Walk down to the flag.',
        data: r => ({ planks: r.int(2, 4), width: r.int(2, 4) }),
        map: d => ['P', ...Array(d.planks * d.width - 1).fill('.'), 'F', 'T', 'T'],
        forbid: [NO_NUMBER_MOVES], hint: 'down(data.planks * data.width)',
      },
      {
        name: 'Remainder Room', goal: 'The flag is at data.n % 6 tiles. % gives the remainder of a division.',
        data: r => { let n; do n = r.int(20, 99); while (n % 6 === 0); return { n } },
        map: d => ['P' + '.'.repeat(d.n % 6 - 1) + 'F' + 'T'.repeat(6 - d.n % 6)],
        forbid: [NO_NUMBER_MOVES], hint: '17 % 6 is 5, because 17 = 2 * 6 + 5. Try right(data.n % 6).',
      },
      {
        name: 'Math Dungeon', goal: 'Boss: right a*b, down a+b, left a*b-c, then down c*2. Traps wait past every turn.',
        data: r => ({ a: r.int(2, 4), b: r.int(2, 4), c: r.int(1, 3) }),
        map: d => carve([['right', d.a * d.b], ['down', d.a + d.b], ['left', d.a * d.b - d.c], ['down', d.c * 2]], { traps: true }),
        require: [VAR], forbid: [NO_NUMBER_MOVES],
        hint: 'Store the parts first: const { a, b, c } = data, or let a = data.a ...',
      },
    ],
  },
  {
    name: 'Conditions', concept: 'Decision making', difficulty: 'Beginner',
    intro: `\`if\` runs code only when a condition is true. \`else\` runs otherwise.
\`\`\`
if (data.color === "red") {
  up()
} else {
  down()
}
\`\`\`
Compare with \`=== !== < > <= >=\`.
Sensors: \`isBlocked("up")\` is true when you cannot go that way. \`look("right")\` names the next tile ("water" is a wall, "rock" is a crate, "key", "door", "trap"...). \`inventory()\` lists what you carry. \`open()\` opens a door next to you with a key.`,
    levels: [
      {
        name: 'Locked Door', goal: 'If you find a key, open the door. If not, take the long way round.',
        data: r => ({ hasKey: r.chance(0.5) }),
        map: d => [`P.${d.hasKey ? 'K' : '.'}D.F`, '.####.', d.hasKey ? '...R..' : '......'],
        require: [IF], starter: 'right(2)\n',
        hint: 'if (inventory().includes("key")) { open(); right(3) } else { ...go back and around }',
      },
      {
        name: 'Color Gate', goal: 'data.color says which side is safe: "red" is up, "blue" is down.',
        data: r => ({ color: r.pick(['red', 'blue']) }),
        map: d => [d.color === 'red' ? '.....' : '..T..', 'PRRRF', d.color === 'blue' ? '.....' : '..T..'],
        require: [IF], forbid: [[/look\(|isBlocked\(/, 'Decide with data.color here.']], hint: 'if (data.color === "red") { up(); right(4); down() } else { ... }',
      },
      {
        name: 'Energy Check', goal: 'You need 5 energy to reach the flag. If you have less, grab the pack below first.',
        data: r => ({ energy: r.int(3, 8) }), pack: 6,
        map: ['P....F', '.#####', 'E#####'],
        require: [IF],
        check: s => s.startEnergy >= 5 && s.steps > 5 ? 'You had enough energy: skip the detour when you can.' : true,
        hint: 'if (energy() < 5) { down(2); up(2) } then right(5)',
      },
      {
        name: 'The Fork', goal: 'One side is blocked. Check before you go.',
        data: r => ({ upOpen: r.chance(0.5) }),
        map: d => [d.upOpen ? '.....' : '#....', 'PRRRF', d.upOpen ? '#....' : '.....'],
        require: [IF], forbid: [[/data\./, 'Use the sensors: isBlocked("up") or look("up").']],
        hint: 'if (isBlocked("up")) { down(); right(4); up() } else { up(); right(4); down() }',
      },
      {
        name: 'Conditional Maze', goal: 'Boss: three forks, each with one side blocked. Use a variable for the fork width.',
        data: r => ({ ups: [r.chance(0.5), r.chance(0.5), r.chance(0.5)] }),
        map: d => {
          const rows = [[], [], []]
          for (let k = 0; k < 3; k++) {
            rows[0].push(d.ups[k] ? '.' : '#', '.', '.', '#')
            rows[1].push('.', 'R', '.', '.')
            rows[2].push(d.ups[k] ? '#' : '.', '.', '.', '#')
          }
          rows[0].push('#'); rows[1].push('F'); rows[2].push('#')
          rows[1][0] = 'P'
          return rows.map(r => r.join(''))
        },
        require: [IF, VAR], forbid: [[/data\./, 'Use the sensors, not data.']],
        hint: 'At each fork: if (isBlocked("up")) { down(); right(2); up() } else { up(); right(2); down() } then right(2).',
      },
    ],
  },
  {
    name: 'Loops', concept: 'Repetition', difficulty: 'Intermediate',
    intro: `A loop repeats code.
\`\`\`
for (let i = 0; i < 5; i++) {
  right()      // runs 5 times
}
while (!atFlag()) {
  right()      // runs until you stand on the flag
}
\`\`\`
\`move(dir, n)\` moves in a direction held in a variable: \`move("left", 2)\`.`,
    levels: [
      {
        name: 'Repeat Steps', goal: 'Walk down the stairs in 4 lines or fewer.', maxLines: 4, require: [LOOP],
        map: carve(Array.from({ length: 8 }, () => [['right', 1], ['down', 1]]).flat()),
        hint: 'for (let i = 0; i < 8; i++) { right(); down() }',
      },
      {
        name: 'Coin Trail', goal: 'Collect every coin. The trail length changes every run.', maxLines: 5, require: [LOOP],
        data: r => ({ n: r.int(4, 8) }),
        map: d => carve(Array.from({ length: d.n }, () => [['right', 2], ['down', 1]]).flat(),
          { items: Object.fromEntries(Array.from({ length: d.n }, (_, i) => [i * 3 + 2, 'C'])) }),
        check: (s, d) => s.coins === d.n || `You have ${s.coins} of ${d.n} coins.`,
        hint: 'while (!atFlag()) { right(2); down() }',
      },
      {
        name: 'Growing Stairs', goal: 'Each step is one tile wider: 1, 2, 3, 4, 5. Use the loop counter.', maxLines: 4, require: [LOOP], forbid: [NO_NUMBER_MOVES],
        map: carve([1, 2, 3, 4, 5].flatMap(n => [['right', n], ['down', 1]]), { traps: true }),
        hint: 'for (let i = 1; i <= 5; i++) { right(i); down() }',
      },
      {
        name: 'Pattern Corridor', goal: 'Rocks block the lane in a pattern. Find it and loop it.', maxLines: 7, require: [LOOP],
        data: r => ({ n: r.int(3, 4) }),
        map: d => {
          const top = [], mid = []
          for (let k = 0; k < d.n; k++) { top.push('#', '.', '.', '.'); mid.push('.', '.', 'R', '.') }
          top.push('#'); mid.push('F'); mid[0] = 'P'
          return [top.join(''), mid.join('')]
        },
        hint: 'One pattern: right(), up(), right(2), down(), right(). Repeat it while you are not on the flag.',
      },
      {
        name: 'Loop Master', goal: 'Boss: a snake path of random size. Limit: 10 lines. Collect every coin.', maxLines: 10, require: [LOOP, IF],
        data: r => ({ rows: r.int(3, 6), width: r.int(6, 12) }),
        map: d => {
          const moves = []
          for (let i = 0; i < d.rows; i++) { moves.push([i % 2 ? 'left' : 'right', d.width]); if (i < d.rows - 1) moves.push(['down', 2]) }
          const items = {}
          for (let i = 0; i < d.rows - 1; i++) items[(i + 1) * d.width + i * 2 + 1] = 'C'
          return carve(moves, { items })
        },
        check: (s, d) => s.coins === d.rows - 1 || `You have ${s.coins} of ${d.rows - 1} coins.`,
        hint: 'Keep the direction in a variable: let dir = "right". Move while not blocked, else down(2) and flip dir.',
      },
    ],
  },
]
