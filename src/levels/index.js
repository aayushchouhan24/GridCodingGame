// All worlds in order. Each level gets an id like "3-2" (world 3, level 2) and its world's info.
import a from './w01-05.js'
import b from './w06-10.js'
import c from './w11-15.js'
import d from './w16-20.js'

export const worlds = [...a, ...b, ...c, ...d]
export const levels = worlds.flatMap((world, w) => world.levels.map((level, i) => Object.assign(level, {
  id: `${w + 1}-${i + 1}`, index: w * 5 + i, world, worldNumber: w + 1, number: i + 1,
})))
