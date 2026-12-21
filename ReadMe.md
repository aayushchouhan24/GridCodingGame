# Grid Coding Puzzle Game

Learn to code by guiding a hero across grid puzzles with real JavaScript.

Play: https://grid-coding-game.vercel.app

## How it works

100 levels in 20 worlds, from your first `right(3)` to dynamic programming. Each world teaches one idea in a short lesson, then gives 5 levels. Level 5 is the boss: it mixes the new idea with the ones before it.

| # | World | # | World |
|---|---|---|---|
| 1 | Basic Movement | 11 | Recursion |
| 2 | Variables | 12 | Searching |
| 3 | Operators | 13 | Sorting |
| 4 | Conditions | 14 | Data Structures |
| 5 | Loops | 15 | Graphs & Pathfinding |
| 6 | Functions | 16 | Greedy Algorithms |
| 7 | Arrays | 17 | Backtracking |
| 8 | Strings | 18 | Dynamic Programming |
| 9 | Advanced Conditions | 19 | State Machines |
| 10 | Debugging | 20 | Final Mastery |

Many levels build a new random map or new data on every run. Your code is also checked on other random versions, so hardcoded answers fail.

## Commands

| Kind | Commands |
|---|---|
| Moving | `right(n)` `left(n)` `up(n)` `down(n)` `move(dir, n)` `wait()` |
| Looking | `isBlocked(dir)` `look(dir)` `here()` `atFlag()` `position()` `map()` |
| Doing | `open()` (door, needs a key) `press()` (switch) `switchOn()` `submit(value)` (answer at a gate) |
| State | `coins()` `energy()` `inventory()` and the level's `data` |
| Hidden list | `size()` `peek(i)` `swap(i, j)` |
| Output | `print(...)` or `console.log(...)` |

`map()` returns the level as rows of text: `.` grass, `#` water, `R` rock, `P` you, `F` flag, `C` or `1`-`9` coin, `K` key, `D` door, `G` gate, `S` switch, `T` trap, `E` energy, `L` traffic light.

## Code layout

- `src/engine/world.js`: the game model. Runs the player's code and records every action.
- `src/engine/worker.js`: runs code in a Web Worker, so an endless loop can be stopped.
- `src/levels/`: the 20 worlds. A level is plain data: goal, map, random data, checks.
- `src/components/Game.js`: Phaser scene that replays the recorded actions.
- `src/components/App.js`: level picker, lesson panel, saved code and progress.

## Develop

```bash
npm install
npm run dev
node scripts/test-levels.mjs   # plays every level with a reference solution on 8 random versions
```

## Art credits

- Dungeon tiles, doors, traps, torches and objects: [Free 2D Top Down Pixel Dungeon Asset Pack](https://craftpix.net/freebies/) by CraftPix.net ([license](https://craftpix.net/file-licenses/)).
- Item icons: Free - Raven Fantasy Icons (16x16), a few frames copied into `public/dungeon/icons.png`.
- Hero, coin, flag and flask: 2D Pixel Dungeon Asset Pack v2.0.
