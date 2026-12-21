import Phaser from "phaser"
import gameConfig from "./Config.js"
import { lightGreen, dataItems, tag, isEdges } from "../engine/world.js"

const { size, canvas, backgroundColor } = gameConfig
// Each game cell is drawn as 2x2 dungeon tiles (32px), so walls get a real wall top and a 2-tile brick face
const CELL = 32, half = CELL / 2, VIEW = 704
const px = v => v * CELL + half

// Dungeon art: craftpix.net "Free 2D Top Down Pixel Dungeon" (walls, doors, traps, fire, objects)
// plus the "2D Pixel Dungeon" pack (hero, coin, flag, flask). All 16px tiles.
const FLOOR = 138
// Trap tiles: holes at the corners of the tileset's trap set, plus the row above where the raised spike tips show.
// Each animation step is 6 sheet rows (+78) further down.
const TRAP = { tl: 31, tr: 33, bl: 57, br: 59, tipl: 18, tipr: 20 }
const ROCKS = [125, 127], KEY = 113, LEVER_OFF = 0, LEVER_ON = 120
// public/dungeon/water.png (built from the tileset's water coasts): columns 0-15 hold the shore tiles, rows are 3 foam frames;
// row 3 holds plain water and submerged-floor variants. Corner keys: n/s = water above/below, w/e = water left/right.
const WC = { cnw: 0, n: 1, cne: 2, w: 3, e: 5, csw: 6, s: 7, cse: 8, dl: 9, dm: 10, dr: 11, tl: 12, tr: 13, bl: 14, br: 15 }
const HERO = 0 // knight; frame HERO + 14 is its second idle frame
let SALT = 0 // per level, so two levels with the same shape still get different decor
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663) ^ (SALT * 83492791)) >>> 0

// frames in /dungeon/icons.png (Raven Fantasy Icons); item words show only their icon; numbers and other values show a small text tag
const ICON = { key: 0, unlock: 0, unlocked: 0, coin: 1, gold: 2, rock: 3, stone: 4, leaf: 5, maple: 5, shell: 6, apple: 7, lemon: 8, flame: 9, comet: 10, sword: 11, potion: 12, book: 13, scroll: 14, skull: 15, bone: 16, fish: 17, carrot: 18, bread: 19, cheese: 20, pearl: 21, trophy: 22, lock: 23, locked: 23, chest: 23, blue: 25, green: 26, red: 27, orange: 28, purple: 30, white: 32, black: 32, pink: 33, yellow: 35 }
const ARROW = { left: 0, up: 90, right: 180, down: -90 } // frame 41 points left
// true/false and on/off show the lever (doors sheet); "toggle" flips it back and forth
const LEVER = { true: LEVER_ON, on: LEVER_ON, false: LEVER_OFF, off: LEVER_OFF, toggle: LEVER_OFF }
// loot for item lists ({ w, v }): sword, potion, book, scroll, skull, bone, fish, carrot, bread, cheese, pearl, trophy
const LOOT = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 2, 1]
const iconOf = v => (ARROW[v] !== undefined ? 41 : ICON[v])

class Play extends Phaser.Scene {
  constructor() { super("play") }

  preload() {
    const sheet = (key, file) => this.load.spritesheet(key, `/dungeon/${file}.png`, { frameWidth: 16, frameHeight: 16 })
    sheet("walls", "walls"); sheet("objects", "objects"); sheet("traps", "traps")
    sheet("doors", "doors"); sheet("heroes", "heroes"); sheet("water", "water")
    this.load.spritesheet("torch", "/dungeon/torch.png", { frameWidth: 32, frameHeight: 48 })
    this.load.spritesheet("brazier", "/dungeon/brazier2.png", { frameWidth: 48, frameHeight: 48 })
    sheet("coin", "coin"); sheet("flag", "flag"); sheet("flask", "flask")
    this.load.spritesheet("door", "/dungeon/door.png", { frameWidth: 32, frameHeight: 32 })
    this.load.spritesheet("gate", "/dungeon/gate.png", { frameWidth: 32, frameHeight: 32 })
    this.load.spritesheet("props", "/dungeon/props.png", { frameWidth: 16, frameHeight: 32 })
    this.load.spritesheet("candles", "/dungeon/candles.png", { frameWidth: 32, frameHeight: 32 })
    this.load.spritesheet("exit", "/dungeon/exit.png", { frameWidth: 32, frameHeight: 48 })
    this.load.spritesheet("chest", "/dungeon/chest.png", { frameWidth: 32, frameHeight: 32 })
    this.load.spritesheet("icons", "/dungeon/icons.png", { frameWidth: 16, frameHeight: 16 })
    this.load.spritesheet("walldoor", "/dungeon/walldoor.png", { frameWidth: 32, frameHeight: 32 })
    this.load.spritesheet("door_side", "/dungeon/door_side.png", { frameWidth: 32, frameHeight: 32 })
    this.load.spritesheet("gate_side", "/dungeon/gate_side.png", { frameWidth: 32, frameHeight: 32 })
    this.load.spritesheet("loader", "/images/loader.png", { frameWidth: 340, frameHeight: 340 })
    this.load.bitmapFont("myFont", "/fonts/myFont.png", "/fonts/myFont.fnt")
  }

  create() {
    const anim = (key, sheet, frames, frameRate, repeat = -1) => this.anims.create({ key, frames: frames.map(frame => ({ key: sheet, frame })), frameRate, repeat })
    anim("hero_idle", "heroes", [HERO, HERO + 14], 3)
    anim("hero_walk", "heroes", [HERO, HERO + 14], 8)
    anim("coin", "coin", [0, 1, 2, 3], 8)
    anim("flag", "flag", [0, 1, 2, 3], 8)
    anim("flask", "flask", [0, 1, 2, 3], 6)
    anim("torch", "torch", [0, 1, 2, 3, 4, 5], 8)
    anim("brazier", "brazier", [0, 1, 2, 3, 4, 5], 8)
    anim("candles", "candles", [0, 1, 2], 6)
    anim("exit_open", "exit", [0, 1, 2, 3, 4], 12, 0)
    anim("chest_open", "chest", [0, 1, 2, 3, 4], 10, 0)
    anim("walldoor_open", "walldoor", [0, 1], 6, 0)
    for (let c = 0; c < 16; c++) anim(`shore${c}`, "water", [c, c + 16, c + 32], 4)
    // Trap holes in the floor; the spikes pop up and sink back, like the tileset demo
    const pop = [...Array(16).fill(0), 1, 2, 3, 4, 4, 4, 3, 2, 1] // mostly holes, a short burst of spikes
    for (const [k, base] of Object.entries(TRAP)) anim(`spikes_${k}`, "traps", pop.map(i => base + 78 * i), 8)
    for (const k of ["door", "gate", "door_side", "gate_side"]) {
      anim(`${k}_open`, k, [0, 1, 2, 3, 4], 14, 0)
      anim(`${k}_close`, k, [4, 3, 2, 1, 0], 14, 0)
    }
    this.anims.create({ key: "loader", frames: this.anims.generateFrameNumbers("loader"), frameRate: 50 })
    this.layer = this.add.container()
    this.flag = this.add.container() // where the goal is; drawTerrain draws the exit itself
    this.player = this.add.sprite(0, 0, "heroes", HERO).play("hero_idle").setDepth(3)
    this.hud = document.querySelector(".hud")
    this.game.events.emit("play-ready")
  }

  /** Draws the level as it is before the code runs. */
  show(snap) {
    this.tweens.killAll()
    this.layer.removeAll(true)
    this.objects = {}
    this.lights = []
    this.mimics = []
    const add = (o, x, y) => { this.layer.add(o); if (x !== undefined) this.objects[`${x},${y}`] = o; return o }
    SALT = snap.salt ?? 0
    this.extra?.forEach(o => o.destroy())
    this.extra = [] // things drawn outside the layer, removed on the next show
    this.drawTerrain(snap, add)
    snap.grid.forEach((row, y) => row.forEach((c, x) => {
      const X = px(x), Y = px(y)
      if (c === "R") add(this.props(x, y), x, y)
      else if (c === "M" || (c === "C" && snap.grid.some(r => r.includes("M")))) {
        // a room of chests: one real (the C), the rest mimics that bite
        const o = this.add.sprite(X, Y - 2, "chest", 0).setScale(0.8).setData("real", c === "C")
        add(o, x, y)
        if (c === "M") this.mimics.push(o)
      }
      else if (c === "C" || (c >= "1" && c <= "9")) {
        const coin = this.add.container(X, Y, [this.add.sprite(0, 0, "coin").play({ key: "coin", startFrame: hash(x, y) % 4 })])
        if (c !== "C") coin.add(this.add.text(3, 1, c, { fontFamily: "monospace", fontSize: "9px", color: "#fff", stroke: "#000", strokeThickness: 2 }).setResolution(4))
        add(coin, x, y)
      }
      else if (c === "K") add(this.add.image(X, Y, "objects", KEY), x, y)
      else if (c === "D" || c === "G") {
        // A front door only fits between walls on its left and right; anywhere else it is seen side-on
        const walled = (snap.grid[y][x - 1] ?? "#") === "#" && (snap.grid[y][x + 1] ?? "#") === "#"
        const key = (c === "D" ? "door" : "gate") + (walled ? "" : "_side")
        const o = this.add.sprite(X, Y, key, c === "G" && snap.gateOpen ? 4 : 0).setData("key", key)
        // side-on: top cap fixed to the base of the wall above, bottom cap standing on the floor before the rim
        add(walled ? o : o.setOrigin(0.5, 0).setPosition(X, Y - 16).setScale(0.85), x, y)
        // the wall the door is set in: the same dark ledge on top as the walls beside it
        if (walled && (snap.grid[y - 1]?.[x] ?? "#") !== "#") for (const i of [0, 1]) add(this.add.image(X - 8 + 16 * i, Y - 24, "walls", 53))
      }
      else if (c === "S") add(this.add.image(X, Y, "doors", snap.switches[`${x},${y}`] ? LEVER_ON : LEVER_OFF), x, y)
      else if (c === "T") add(this.add.container(X, Y, [["tipl", -8, -20], ["tipr", 8, -20], ["tl", -8, -4], ["tr", 8, -4], ["bl", -8, 12], ["br", 8, 12]].map(([k, dx, dy]) => this.add.sprite(dx, dy - 4, "traps", TRAP[k]).play(`spikes_${k}`))).setScale(0.65), x, y) // 48px of spikes squeezed inside the 32px cell
      else if (c === "E") add(this.add.sprite(X, Y, "flask").play("flask"), x, y)
      else if (c === "L") {
        // A spike gate: spikes up = red (blocked), sunk into the floor = green (go)
        const parts = [["tipl", -8, -20], ["tipr", 8, -20], ["tl", -8, -4], ["tr", 8, -4], ["bl", -8, 12], ["br", 8, 12]].map(([k, dx, dy]) => this.add.sprite(dx, dy - 4, "traps", TRAP[k]).setData("base", TRAP[k]))
        add(this.add.container(X, Y, parts).setScale(0.65), x, y)
        this.lights.push({ x, parts })
      }
    }))
    this.drawData(snap, add)
    this.gates = Object.entries(this.objects).filter(([k]) => { const [x, y] = k.split(",").map(Number); return snap.grid[y][x] === "G" }).map(([, o]) => o)
    this.setLights(0)
    this.flag.setPosition(px(snap.flag.x), px(snap.flag.y))
    this.player.setPosition(px(snap.start.x), px(snap.start.y)).setAlpha(1).setFlipX(false).play("hero_idle")
    this.dir = "down"
    this.energy = snap.energy
    this.setHud()
    // Zoom the camera onto the map so small levels fill the canvas
    const cam = this.cameras.main
    cam.setZoom(this.zoomFor(snap))
    cam.roundPixels = true
    if (!this.vignette && cam.postFX) this.vignette = cam.postFX.addVignette(0.5, 0.5, 0.95, 0.35)
    const room = this.roomFor(snap)
    cam.centerOn(room.cx * CELL, room.cy * CELL)
  }

  // The level sits in one rectangular room (see roomFor): a brick wall along its top, the stone rim on the other sides.
  // Inside the room every blocked cell is water, with stone lips and a brick drop with foam where floor overhangs it;
  // a lone blocked cell is a pair of barrels or vases. Outside the room is the dark void. Each cell is 2x2 tiles.
  drawTerrain(snap, add) {
    const { grid } = snap
    const open = (x, y) => (grid[y]?.[x] ?? "#") !== "#"
    const room = this.roomFor(snap), inRoom = (x, y) => x >= room.x0 && x < room.x1 && y >= room.y0 && y < room.y1
    // Draw what the camera sees
    const span = VIEW / CELL / this.zoomFor(snap)
    const X0 = Math.floor(room.cx - span / 2) - 1, X1 = Math.ceil(room.cx + span / 2) + 1, Y0 = Math.floor(room.cy - span / 2) - 1, Y1 = Math.ceil(room.cy + span / 2) + 1
    const kind = {}
    const key = (x, y) => `${x},${y}`
    // Wall pieces inside the room: one cell is a pillar, two or more rows deep is a wall block with a brick face,
    // a single row is a water channel. Anything joined to the room's edge is the room's own wall.
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
      if (open(x, y) || kind[key(x, y)]) continue
      if (!inRoom(x, y)) { kind[key(x, y)] = "v"; continue }
      const part = [[x, y]], seen = new Set([key(x, y)])
      let edge = false
      for (let i = 0; i < part.length; i++) {
        const [a, b] = part[i]
        if (a === room.x0 || a === room.x1 - 1 || b === room.y0 || b === room.y1 - 1) edge = true
        for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (inRoom(c, d) && !open(c, d) && !seen.has(key(c, d))) { seen.add(key(c, d)); part.push([c, d]) }
      }
      const rows = new Set(part.map(([, b]) => b)).size
      const k = edge || rows >= 2 ? "v" : part.length === 1 ? "pillar" : "w"
      for (const [a, b] of part) kind[key(a, b)] = k
    }
    const fx = snap.flag.x, fy = snap.flag.y
    const water = (x, y) => kind[key(x, y)] === "w"
    const isVoid = (x, y) => !open(x, y) && (kind[key(x, y)] ?? "v") === "v"
    const clear = (x, y) => !isVoid(x, y)
    const voidFace = (x, y) => isVoid(x, y) && clear(x, y + 1)
    const tile = (tx, ty, frame) => add(this.add.image(tx * 16 + 8, ty * 16 + 8, "walls", frame))
    // Shore and drop tiles foam in 3 frames; column c of the water sheet, see public/dungeon/water.png
    const shore = (tx, ty, c) => add(this.add.sprite(tx * 16 + 8, ty * 16 + 8, "water", c).play({ key: `shore${c}`, startFrame: (tx + ty) % 3 }))
    const ends = (l, r, row) => [l ? row[1] : row[0], r ? row[1] : row[2]]
    const g = this.add.graphics()
    const deco = []
    // Floor subtile: a stone lip toward water, the tileset's border toward the void
    const sub = (tx, ty, wy, wx, wd, base) => {
      if (wy || wx) { // lip tiles are see-through at the edge, so water goes under them
        add(this.add.image(tx * 16 + 8, ty * 16 + 8, "water", 48))
        return shore(tx, ty, WC[wy && wx ? `c${wy}${wx}` : wy || wx])
      }
      tile(tx, ty, base)
      if (wd) shore(tx, ty, WC[wd])
    }
    const plain = (tx, ty) => hash(ty, tx) % 23 === 0 ? 228 + (hash(tx, ty) % 2) : FLOOR
    const floor = (x, y) => {
      const l = isVoid(x - 1, y), r = isVoid(x + 1, y), d = isVoid(x, y + 1)
      const n = water(x, y - 1) && "n", s = water(x, y + 1) && "s", wl = water(x - 1, y) && "w", wr = water(x + 1, y) && "e"
      const tx = x * 2, ty = y * 2
      sub(tx, ty, n, wl, !n && !wl && water(x - 1, y - 1) && "tl", l ? 137 : plain(tx, ty))
      sub(tx + 1, ty, n, wr, !n && !wr && water(x + 1, y - 1) && "tr", r ? 139 : plain(tx + 1, ty))
      sub(tx, ty + 1, s, wl, !s && !wl && water(x - 1, y + 1) && "bl", d ? (l ? 154 : 155) : l ? 137 : plain(tx, ty + 1))
      sub(tx + 1, ty + 1, s, wr, !s && !wr && water(x + 1, y + 1) && "br", d ? (r ? 156 : 155) : r ? 139 : plain(tx + 1, ty + 1))
    }
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
      const h = hash(x, y) % 100, tx = x * 2, ty = y * 2, k = kind[key(x, y)]
      if (!k) { floor(x, y); continue }
      if (k === "pillar") { // stone pillar standing on the floor
        floor(x, y)
        deco.push(["pillar", x, y]) // drawn last: its top reaches into the cell above
        continue
      }
      if (k === "w") {
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) add(this.add.image((tx + i) * 16 + 8, (ty + j) * 16 + 8, "water", 48 + (hash(tx + i, ty + j) % 9 < 7 ? 0 : 1 + (hash(ty + j, tx + i) % 4))))
        if (!water(x, y - 1)) { // floor or wall overhangs: brick drop with foam
          shore(tx, ty, water(x - 1, y) && water(x - 1, y - 1) ? WC.dl : WC.dm)
          shore(tx + 1, ty, water(x + 1, y) && water(x + 1, y - 1) ? WC.dr : WC.dm)
        }
        continue
      }
      if (voidFace(x, y)) {
        const [a, b] = ends(voidFace(x - 1, y), voidFace(x + 1, y), [86, 87, 88])
        tile(tx, ty + 1, a); tile(tx + 1, ty + 1, b)
        const [c1, c2] = ends(voidFace(x - 1, y), voidFace(x + 1, y), [69, 70, 71])
        tile(tx, ty, c1); tile(tx + 1, ty, c2)
        if (voidFace(x - 1, y) && voidFace(x + 1, y) && !(Math.abs(x - snap.flag.x) <= 1 && y === snap.flag.y - 1)) {
          if (h < 14) deco.push(["torch", px(x), px(y) - 4])
          else if (h < 26) deco.push(["niche", tx, ty])
          else if (h < 34) deco.push(["window", tx, ty])
          else if (h < 40) deco.push(["shield", px(x), px(y)])
        }
        continue
      }
      // Dark void; the row above a brick face is the face's ledge, sides touching floor get the stone rim
      const l = clear(x - 1, y), r = clear(x + 1, y), u = clear(x, y - 1)
      tile(tx, ty, u ? (l ? 18 : 19) : l ? 35 : 36)
      tile(tx + 1, ty, u ? (r ? 20 : 19) : r ? 37 : 36)
      if (voidFace(x, y + 1)) {
        const [a, b] = ends(voidFace(x - 1, y + 1) && !l, voidFace(x + 1, y + 1) && !r, [52, 53, 54])
        tile(tx, ty + 1, a); tile(tx + 1, ty + 1, b)
      } else { tile(tx, ty + 1, l ? 35 : 36); tile(tx + 1, ty + 1, r ? 37 : 36) }
    }
    // Shadow on the floor under a wall face, and very faint cell lines so steps are easy to count
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) if (open(x, y) && voidFace(x, y - 1)) g.fillStyle(0x000000, 0.25).fillRect(x * CELL, y * CELL, CELL, 4)
    // Cell lines only in the counting worlds, and only where the hero can walk: one thin light line per edge
    const reach = new Set(snap.countGrid ? [`${snap.start.x},${snap.start.y}`] : []), todo = snap.countGrid ? [[snap.start.x, snap.start.y]] : []
    while (todo.length) {
      const [x, y] = todo.pop()
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (open(a, b) && !reach.has(`${a},${b}`)) { reach.add(`${a},${b}`); todo.push([a, b]) }
    }
    g.lineStyle(1, 0xffffff, 0.07)
    for (const k of reach) {
      const [x, y] = k.split(",").map(Number)
      g.lineBetween(x * CELL, y * CELL + 0.5, x * CELL + CELL, y * CELL + 0.5).lineBetween(x * CELL + 0.5, y * CELL, x * CELL + 0.5, y * CELL + CELL)
      if (!reach.has(`${x + 1},${y}`)) g.lineBetween(x * CELL + CELL - 0.5, y * CELL, x * CELL + CELL - 0.5, y * CELL + CELL)
      if (!reach.has(`${x},${y + 1}`)) g.lineBetween(x * CELL, y * CELL + CELL - 0.5, x * CELL + CELL, y * CELL + CELL - 0.5)
    }
    add(g)
    // Goal: a door set in the wall above it, else a treasure chest on it; either opens when the hero arrives
    this.exitDoor = voidFace(fx, fy - 1) ? add(this.add.sprite(px(fx), px(fy - 1), "walldoor", 0)) : this.add.sprite(px(fx), px(fy) - 4, "chest", 0).setDepth(4) // in front of the hero, who stands behind it
    if (this.exitDoor.texture.key === "chest") this.extra.push(this.exitDoor)
    for (const [kind, X, Y, f] of deco) {
      if (kind === "prop") add(this.props(X, Y))
      else if (kind === "pillar") for (const [f, dy] of [[274, -8], [291, 8], [393, 24]]) add(this.add.image(px(X), Y * CELL + dy, "walls", f))
      else if (kind === "torch") add(this.add.sprite(X, Y, "torch").play({ key: "torch", startFrame: (X + Y) % 6 }))
      else if (kind === "shield") add(this.add.image(X, Y, "objects", 174 + ((X + Y) % 2)))
      else if (kind === "window") { tile(X, Y, 456); tile(X + 1, Y, 457); tile(X, Y + 1, 473); tile(X + 1, Y + 1, 474) } // barred arch
      else { // arched wall niche with candles
        tile(X, Y, 442); tile(X + 1, Y, 443); tile(X, Y + 1, 459); tile(X + 1, Y + 1, 460)
        add(this.add.sprite(X * 16 + 16, Y * 16 + 18, "candles").play({ key: "candles", startFrame: (X + Y) % 3 }))
      }
    }
  }

  // The room around the level: one cell of water on the sides and below, the top wall right above the first row,
  // and at least 9x5 so a short corridor still sits in a room
  roomFor(snap) {
    const x0 = snap.ox, x1 = snap.ox + snap.w, y0 = snap.oy, y1 = snap.oy + snap.h
    return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 - 1 } // centre a bit higher to show the top wall
  }
  // Fit the room plus its top wall and a rim of void
  zoomFor(snap) { const r = this.roomFor(snap); return Math.min(2.5, VIEW / CELL / (r.x1 - r.x0 + 1), VIEW / CELL / (r.y1 - r.y0 + 3)) }
  // Two barrels, vases or crates side by side, at the hero's scale (public/dungeon/props.png: 8 items, 16x32)
  props(x, y) {
    const h = hash(x, y)
    // scaled down so the floor tile shows around them
    return this.add.container(px(x), px(y), [this.add.image(-6, -2, "props", h % 8), this.add.image(6, 2, "props", (h >> 4) % 8)]).setScale(0.7)
  }

  // The level's data on screen: one labelled crate per list item (or letter), on floor the hero cannot reach,
  // at most 16; nothing when there is no such floor. peek/swap/submit animate them during the replay.
  drawData(snap, add) {
    this.items = []; this.wiring = null; this.gateRoom = !!snap.gateRoom; this.away = false
    if (snap.dataOnMap) return // the level's map already is its data
    const d = snap.data ?? {}, n = d.hidden?.length ?? 0
    this.listLen = n
    // a long hidden list shows 12 chests, each standing for a slice; a peek lights the chest of its slice
    this.slotOf = i => (n > 16 ? Math.round((i * 11) / (n - 1)) : i)
    const vals = dataItems(d)
    if (!vals) return
    const g = snap.grid, open = (x, y) => !"#R".includes(g[y]?.[x] ?? "#") // crates block too
    const reach = new Set([`${snap.start.x},${snap.start.y}`]), todo = [[snap.start.x, snap.start.y]]
    while (todo.length) {
      const [x, y] = todo.pop()
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (open(a, b) && !reach.has(`${a},${b}`)) { reach.add(`${a},${b}`); todo.push([a, b]) }
    }
    // longest run of free floor, lowest row first
    let best = null
    const runs = []
    for (let y = g.length - 1; y >= 0; y--) for (let x = 0, run = 0; x <= g[y].length; x++) {
      if (x < g[y].length && g[y][x] === "." && !reach.has(`${x},${y}`)) { run++; continue }
      if (run >= 4) runs.push({ x: x - run, y, run })
      if (run >= vals.length && (!best || run > best.run)) best = { x: x - run, y, run }
      run = 0
    }
    const mat = Object.values(d).find(v => Array.isArray(v) && v.length >= 4 && v[0]?.length >= 4 && v.every(r => r.length === v[0].length && ((typeof r === "string" && /^[.#]+$/.test(r)) || (Array.isArray(r) && r.every(Number.isFinite)))))
    if (mat) return this.drawMatrix(mat, runs, add, (x, y) => (g[y]?.[x] ?? "#") !== "#" && !reach.has(`${x},${y}`))
    if (snap.gateRoom) {
      // chests three rows out; the hero walks the open row between them and the vault wall, never through it
      const sy = snap.start.y, sx = snap.start.x, dir = (g[sy + 1]?.[sx] ?? "#") !== "#" ? 1 : -1
      const open = (x, y) => g[y]?.[x] === "."
      const find = (cy, wy) => {
        let found = null
        for (let x = 0, run = 0; x <= (g[cy]?.length ?? 0); x++) {
          if (open(x, cy) && open(x, wy)) { run++; continue }
          const r = { x: x - run, y: cy, run }, lo = Math.min(sx, r.x), hi = Math.max(sx, r.x + r.run - 1)
          let path = true
          for (let i = lo; i <= hi && path; i++) path = open(i, wy) || (i === sx && g[wy]?.[i] === "P")
          if (run >= vals.length && path && (!found || run > found.run)) found = r
          run = 0
        }
        return found
      }
      best = find(sy + 3 * dir, sy + 2 * dir)
      const cy = best ? sy + 3 * dir : sy + 2 * dir
      if (!best) { best = find(cy, cy); this.gateRoom = false } // no clear walking row: the chests just react
      this.standY = px(sy + 2 * dir); this.hallDir = dir
      if (best) this.clearProps(best.x * CELL - 8, (best.x + best.run) * CELL + 8, Math.min(px(sy), px(cy)) - 40, Math.max(px(sy), px(cy)) + 40)
    }
    if (!best) return // no spare floor: show nothing rather than clutter the walls
    // [start, end] pairs draw as glowing bars on a time line instead of chests
    const spans = Object.values(d).find(v => Array.isArray(v) && v.length > 1 && v.every(e => Array.isArray(e) && e.length === 2 && e.every(Number.isFinite) && e[0] <= e[1]))
    if (spans) return this.drawSpans(spans, best, add, snap.gateRoom ? this.hallDir : -1)
    // a grid of "."/"#" rows or of numbers draws as a glowing mini map; switch wiring as levers and lamps
    if (Array.isArray(d.wiring)) return this.drawWiring(d.wiring, best, add)
    const step = Math.min(CELL, (best.run * CELL) / vals.length)
    const x0 = best.x * CELL + (best.run * CELL - step * vals.length) / 2, y0 = px(best.y)
    vals.forEach((v, i) => {
      const c = this.add.container(x0 + step * (i + 0.5), y0)
      // a small chest with a dark tag above it showing the value
      const chest = this.add.sprite(0, 2, "chest", 0).setScale(0.7)
      // hidden values ("?", "#k") start as a closed chest with no icon
      // the chest art sits low in its frame, so the tag goes just above it
      const icon = this.add.image(0, -6, "icons", 14).setScale(0.75)
      const t = this.add.text(0, -6, "", { fontFamily: "monospace", fontSize: "8px", fontStyle: "bold", color: "#ffe9a8", stroke: "#15141b", strokeThickness: 3 }).setOrigin(0.5).setResolution(8)
      // the tag floats gently above the chest
      this.tweens.add({ targets: [icon, t], y: -9, duration: 900 + i * 70, yoyo: true, repeat: -1, ease: "Sine.inOut" })
      c.add([chest, icon, t])
      const it = { c, chest, icon, t, value: v }
      const loot = d.items?.[i]
      if (loot && Number.isFinite(loot.w) && Number.isFinite(loot.v)) {
        // a knapsack item: loot icon, its weight in grey and value in gold
        // item icon, then its weight, then a coin with its value
        icon.setFrame(LOOT[i % LOOT.length]).setY(-26)
        t.setText(`${loot.w}kg`).setFontSize(7).setColor("#d8d5e8").setPosition(0, -15)
        const cv = this.add.text(3, -6, String(loot.v), { fontFamily: "monospace", fontSize: "7px", fontStyle: "bold", color: "#ffd75e", stroke: "#15141b", strokeThickness: 2 }).setOrigin(0, 0.5).setResolution(8)
        c.add([this.add.image(-3, -6, "icons", ICON.coin).setScale(0.45), cv])
        this.tweens.killTweensOf([icon, t]); this.tweens.add({ targets: icon, y: -29, duration: 900 + i * 70, yoyo: true, repeat: -1, ease: "Sine.inOut" })
      } else if (!/^[?#]/.test(v)) this.label(it, v)
      else { icon.setVisible(false); t.setVisible(false) }
      this.items.push(it)
      add(c)
    })
    // keep the space above the chests clear of props
    for (const p of this.layer.list) if (p.list?.[0]?.texture?.key === "props" && p.x > x0 - 8 && p.x < x0 + step * vals.length + 8 && p.y < y0 && p.y > y0 - 48) p.setVisible(false)
    // a numeric target floats above the row as a coin with its value
    const goalNum = Number.isFinite(d.target) ? [ICON.coin, String(d.target)] : Number.isFinite(d.capacity) ? [ICON.chest, `max ${d.capacity}kg`] : null
    if (goalNum && !hasLinks()) {
      const cx = x0 + (step * vals.length) / 2, cy = y0 - (d.items ? 44 : 26)
      const coin = this.add.image(cx - 6, cy, "icons", goalNum[0]).setScale(0.8), t = this.add.text(cx + 3, cy, goalNum[1], { fontFamily: "monospace", fontSize: "8px", fontStyle: "bold", color: "#ffe9a8", stroke: "#15141b", strokeThickness: 3 }).setOrigin(0, 0.5).setResolution(8)
      add(coin.setDepth(6)); add(t.setDepth(6))
      this.tweens.add({ targets: [coin, t], y: cy - 3, duration: 1000, yoyo: true, repeat: -1, ease: "Sine.inOut" })
    }
    function hasLinks() { return Object.values(d).some(o => isEdges(o) || (o && typeof o === "object" && !Array.isArray(o) && Object.values(o).every(e => Array.isArray(e)))) }
    // a graph ({ A: ["B", "C"], ... }) links its chests with glowing magic threads, sparks running along them
    // graph links as [a, b, cost?]: from an adjacency object or a road list
    const adj = Object.values(d).find(o => o && typeof o === "object" && !Array.isArray(o) && Object.values(o).every(e => Array.isArray(e) && e.every(n => n in o)))
    const roads = Object.values(d).find(isEdges)
    const links = adj ? Object.entries(adj).flatMap(([a, bs]) => bs.map(b => [a, b])) : roads
    if (links) {
      const keys = adj ? Object.keys(adj) : vals, done = new Set()
      // normal blending so crossings don't pile up into bright blobs
      const glow = this.add.graphics(), core = this.add.graphics()
      glow.lineStyle(1.5, 0x3fa9ff, 0.22); core.lineStyle(0.5, 0xbff0ff, 0.9)
      for (const [a, b, cost] of links) {
        const i = keys.indexOf(a), j = keys.indexOf(b), id = [i, j].sort().join()
        if (i === j || done.has(id)) continue
        done.add(id)
        const xa = x0 + step * (i + 0.5), xb = x0 + step * (j + 0.5), top = y0 - 17
        const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(xa, top), new Phaser.Math.Vector2((xa + xb) / 2, top - 4 - 9 * Math.abs(i - j)), new Phaser.Math.Vector2(xb, top))
        curve.draw(glow, 24); curve.draw(core, 24)
        if (cost !== undefined) { const m = curve.getPoint(0.5); add(this.add.text(m.x, m.y - 1, String(cost), { fontFamily: "monospace", fontSize: "6px", fontStyle: "bold", color: "#bff0ff", stroke: "#0b2a4a", strokeThickness: 2 }).setOrigin(0.5, 1).setResolution(8).setDepth(6)) }
        const spark = this.add.circle(xa, top, 1, 0xe6fbff).setBlendMode(Phaser.BlendModes.ADD)
        const p = { t: 0 }
        this.tweens.add({ targets: p, t: 1, duration: 1400 + 300 * Math.abs(i - j), delay: done.size * 220, repeat: -1, yoyo: true, ease: "Sine.inOut", onUpdate: () => { const v = curve.getPoint(p.t); spark.setPosition(v.x, v.y) } })
        add(spark.setDepth(5))
      }
      add(glow.setDepth(3)); add(core.setDepth(4))
      this.tweens.add({ targets: glow, alpha: 0.5, duration: 1100, yoyo: true, repeat: -1, ease: "Sine.inOut" })
      // clear props from under the arcs (the hall holding the chests is out of the hero's reach)
      const x1 = x0 + step * keys.length
      for (const p of this.layer.list) if (p.list?.[0]?.texture?.key === "props" && p.x > x0 - 8 && p.x < x1 + 8 && p.y < y0 && p.y > y0 - 80) p.setVisible(false)
      // a rune dot where the threads meet each letter
      keys.forEach((_, i) => add(this.add.circle(x0 + step * (i + 0.5), y0 - 17, 1, 0xbff0ff).setStrokeStyle(0.5, 0x3fa9ff).setDepth(5)))
      // node letters glow like runes
      for (const it of this.items) it.t.setColor("#bff0ff").setStroke("#0b2a4a", 3).setShadow(0, 0, "#3fa9ff", 6, true, true)
    }
  }

  // show a value as its icon, or as text when it has none
  clearProps(xa, xb, ya, yb) {
    for (const p of this.layer.list) if (p.list?.[0]?.texture?.key === "props" && p.x > xa && p.x < xb && p.y > ya && p.y < yb) p.setVisible(false)
  }
  drawMatrix(m, runs, add, free) {
    // pick the free floor area (a row run grown up and down) where the map can be drawn biggest
    const rows = m.length, cols = m[0].length
    let fit = null
    for (const run of runs) {
      const mx = run.x + (run.run >> 1)
      let ylo = run.y, yhi = run.y
      while (free(mx, ylo - 1)) ylo--
      while (free(mx, yhi + 1)) yhi++
      const cs = Math.min(6, (run.run * CELL - 16) / cols, ((yhi - ylo + 1) * CELL - 8) / rows)
      if (!fit || cs > fit.cs) fit = { cs, best: run, ylo, yhi }
    }
    if (!fit) return
    const { cs, best, ylo, yhi } = fit, w = cs * cols, h = cs * rows
    const left = best.x * CELL + (best.run * CELL - w) / 2, top = ylo * CELL + ((yhi - ylo + 1) * CELL - h) / 2, bottom = top + h
    this.clearProps(left - 20, left + w + 20, top - 20, bottom + 8)
    const nums = typeof m[0] !== "string", flat = nums ? m.flat() : [], lo = Math.min(...flat), hi = Math.max(...flat)
    const mix = (a, b, t) => { const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(a), Phaser.Display.Color.ValueToColor(b), 100, t * 100); return Phaser.Display.Color.GetColor(c.r, c.g, c.b) }
    // a mosaic set into the floor: stone rim, flagstones, tiny crates for walls; costs tint the stones
    const g = this.add.graphics()
    g.fillStyle(0x2a2833, 1).fillRect(left - 3, top - 3, w + 6, h + 6).lineStyle(1, 0x6d6a85, 1).strokeRect(left - 2.5, top - 2.5, w + 5, h + 5)
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const v = m[y][x], X = left + x * cs, Y = top + y * cs
      g.fillStyle(nums ? mix(0x6f8f5a, 0x9a4a3a, (v - lo) / (hi - lo || 1)) : (x + y) % 2 ? 0x9895b0 : 0x8e8ba6, 1).fillRect(X + 0.25, Y + 0.25, cs - 0.5, cs - 0.5)
      if (v === "#") g.fillStyle(0x1b1a22, 1).fillRect(X + 0.25, Y + 0.25, cs - 0.5, cs - 0.5) // walls are dark pits
    }
    add(g.setDepth(4))
    // start and end: a flame and a chest
    add(this.add.image(left + cs / 2, top + cs / 2, "icons", ICON.flame).setDisplaySize(cs * 1.3, cs * 1.3).setDepth(6))
    add(this.add.image(left + w - cs / 2, top + h - cs / 2, "icons", ICON.chest).setDisplaySize(cs * 1.3, cs * 1.3).setDepth(6))
  }
  drawWiring(wiring, best, add) {
    // switches on the left, lamps on the right; a glowing thread for each wire
    const n = wiring.length, lamps = Math.max(4, ...wiring.flat().map(l => l + 1)), slots = n + lamps + 1
    const step = Math.min(CELL, (best.run * CELL) / slots), x0 = best.x * CELL + (best.run * CELL - step * slots) / 2, y0 = px(best.y)
    const X = i => x0 + step * (i + 0.5)
    this.clearProps(x0 - 8, x0 + step * slots + 8, y0 - 60, y0 + 8)
    this.levers = wiring.map((_, i) => add(this.add.image(X(i), y0, "doors", LEVER_OFF).setDepth(5)))
    this.lamps = Array.from({ length: lamps }, (_, j) => add(this.add.image(X(n + 1 + j), y0 - 2, "icons", ICON.flame).setAlpha(0.3).setDepth(5)).setData("on", false))
    const gl = this.add.graphics(), core = this.add.graphics()
    gl.lineStyle(1.5, 0x3fa9ff, 0.22); core.lineStyle(0.5, 0xbff0ff, 0.9)
    wiring.forEach((ls, i) => ls.forEach(j => {
      const a = X(i), b = X(n + 1 + j), top = y0 - 10
      const c = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(a, top), new Phaser.Math.Vector2((a + b) / 2, top - 6 - 3 * Math.abs(n + 1 + j - i)), new Phaser.Math.Vector2(b, top))
      c.draw(gl, 24); c.draw(core, 24)
    }))
    add(gl.setDepth(3)); add(core.setDepth(4))
    this.wiring = wiring
  }
  drawSpans(spans, best, add, away = -1) {
    // bars stack away from the hero's path (up by default)
    const lo = Math.min(...spans.map(e => e[0])), hi = Math.max(...spans.map(e => e[1]))
    const xa = best.x * CELL + 10, xb = (best.x + best.run) * CELL - 10, X = t => xa + ((t - lo) / (hi - lo || 1)) * (xb - xa)
    const gap = 5, axis = px(best.y) + (away < 0 ? 4 : -12), top = away < 0 ? axis - 6 - spans.length * gap : axis + 8
    for (const p of this.layer.list) if (p.list?.[0]?.texture?.key === "props" && p.x > xa - 20 && p.x < xb + 20 && p.y < axis + 8 && p.y > top - 20) p.setVisible(false)
    const g = this.add.graphics()
    // the time axis with a tick and number every few units
    g.lineStyle(0.5, 0xbff0ff, 0.6).lineBetween(xa, axis, xb, axis)
    const every = Math.max(1, Math.ceil((hi - lo) / 8))
    for (let t = lo; t <= hi; t += every) {
      g.lineBetween(X(t), axis - 1.5, X(t), axis + 1.5)
      add(this.add.text(X(t), away < 0 ? axis + 2 : axis - 2, String(t), { fontFamily: "monospace", fontSize: "6px", color: "#bff0ff", stroke: "#15141b", strokeThickness: 2 }).setOrigin(0.5, away < 0 ? 0 : 1).setResolution(8).setDepth(6))
    }
    add(g.setDepth(4))
    const colors = [0x3fa9ff, 0x9b6bff, 0x4fd9a0, 0xffc857, 0xff7aa8]
    spans.forEach(([a, b], i) => {
      const y = top + i * gap, c = colors[i % colors.length]
      const bar = this.add.rectangle(X(a), y, Math.max(2, X(b) - X(a)), 3, c, 0.9).setOrigin(0, 0.5).setStrokeStyle(0.5, 0xffffff, 0.5)
      const glow = this.add.rectangle(X(a) - 1, y, Math.max(2, X(b) - X(a)) + 2, 5, c, 0.25).setOrigin(0, 0.5).setBlendMode(Phaser.BlendModes.ADD)
      add(glow.setDepth(4)); add(bar.setDepth(5))
      // bars shimmer in one after another
      bar.setScale(0, 1); glow.setAlpha(0)
      this.tweens.add({ targets: bar, scaleX: 1, duration: 400, delay: i * 90, ease: "Cubic.out" })
      this.tweens.add({ targets: glow, alpha: { from: 0.15, to: 0.45 }, duration: 900, delay: i * 90, yoyo: true, repeat: -1, ease: "Sine.inOut" })
    })
  }
  label(it, v) {
    // "red:30" shows the red gem with 30 beside it
    const [k, n] = String(v).split(":")
    it.flip?.remove(); it.flip = null
    if (LEVER[k] !== undefined) {
      it.icon.setTexture("doors", LEVER[k]).setAngle(0).clearTint().setVisible(true).setX(0); it.t.setVisible(false)
      if (k === "toggle") it.flip = this.time.addEvent({ delay: 500, loop: true, callback: () => it.icon.active && it.icon.setFrame(it.icon.frame.name == LEVER_ON ? LEVER_OFF : LEVER_ON) })
      return
    }
    const f = iconOf(k)
    it.icon.setTexture("icons", f ?? 14).setVisible(f !== undefined)
    if (f !== undefined) {
      it.icon.setFrame(f).setAngle(ARROW[k] ?? 0)
      if (k === "black") it.icon.setTint(0x5a5a70)
      it.t.setText(n ?? "").setFontSize(7).setVisible(!!n)
      const w = n ? 13 + it.t.width : 0
      it.icon.setX(n ? -w / 2 + 6 : 0); it.t.setX(n ? w / 2 - it.t.width / 2 - 1 : 0)
    } else { it.t.setText(String(v).slice(0, 6)).setFontSize(8).setX(0).setVisible(true) }
  }

  // In gate rooms the hero walks over to the chest it is working on, and back before it moves again
  async walkLine(x1, y1, tween) {
    const x0 = this.player.x, y0 = this.player.y, d = Math.abs(x1 - x0) + Math.abs(y1 - y0)
    if (d < 1) return
    if (x1 !== x0) this.face(x1 > x0 ? "right" : "left")
    if (this.player.anims.currentAnim?.key !== "hero_walk") this.player.play("hero_walk")
    await tween({ targets: this.player, x: x1, y: y1, duration: (d / CELL) * this.stepMs })
  }
  async visit(x, tween) {
    if (!this.gateRoom || !this.stepMs) return
    if (!this.away) { this.home = { x: this.player.x, y: this.player.y }; this.away = true; await this.walkLine(this.player.x, this.standY, tween) }
    await this.walkLine(x, this.standY, tween)
    this.player.play("hero_idle")
  }
  async goHome(tween) {
    if (!this.away) return
    this.away = false
    await this.walkLine(this.home.x, this.standY, tween)
    await this.walkLine(this.home.x, this.home.y, tween)
  }

  async dataAction(a, tween) {
    if (a.t === "submit" && this.wiring && Array.isArray(a.value)) {
      // flip each pressed switch and the lamps it is wired to
      for (const i of a.value) {
        if (!this.levers[i]) continue
        await this.visit(this.levers[i].x, tween)
        this.levers[i].setFrame(LEVER_ON)
        for (const j of this.wiring[i]) { const l = this.lamps[j]; if (!l) continue; const on = !l.getData("on"); l.setData("on", on); l.setAlpha(on ? 1 : 0.3) }
        await tween({ targets: this.levers[i], y: this.levers[i].y - 3, duration: 120, yoyo: true })
      }
      return
    }
    const items = this.items ?? []
    if (!items.length) return
    if (a.t === "peek") {
      const it = items[this.slotOf(a.i)]; if (!it) return
      await this.visit(it.c.x, tween)
      this.label(it, tag(a.value)); it.t.setColor("#7ee3ff")
      await tween({ targets: it.c, y: it.c.y - 5, duration: 90, yoyo: true })
    } else if (a.t === "swap") {
      const p = items[this.slotOf(a.i)], q = items[this.slotOf(a.j)]; if (!p || !q || p === q) return
      await this.visit((p.c.x + q.c.x) / 2, tween)
      const [px1, qx1] = [p.c.x, q.c.x]
      await Promise.all([tween({ targets: p.c, x: qx1, duration: 180 }), tween({ targets: q.c, x: px1, duration: 180 })])
      ;[items[this.slotOf(a.i)], items[this.slotOf(a.j)]] = [q, p]
    } else if (a.t === "submit") {
      const v = a.value, glow = a.ok ? 0x4fd97a : 0xff6b6b
      if (Array.isArray(v) && v.length === items.length) {
        // put the crates in the submitted order
        const slots = items.map(it => it.c.x), left = [...items]
        await this.visit((slots[0] + slots.at(-1)) / 2, tween)
        await Promise.all(v.map((e, k) => {
          const i = left.findIndex(it => it.value === tag(e) || it.value.startsWith(`${e}:`))
          const it = i >= 0 ? left.splice(i, 1)[0] : left.shift()
          return tween({ targets: it.c, x: slots[k], duration: 300 })
        }))
        items.forEach(it => { it.t.setColor(a.ok ? "#4fd97a" : "#ff6b6b"); if (!a.ok) it.icon.setTint(0xff6b6b) })
        return
      }
      // a list of positions opens each of those chests
      if (Array.isArray(v) && v.length && v.every(k => Number.isInteger(k) && k >= 0 && k < items.length)) {
        await this.visit(items[v[0]].c.x, tween)
        await Promise.all(v.map(k => { const it = items[k]; it.chest.play("chest_open"); it.t.setColor(a.ok ? "#4fd97a" : "#ff6b6b"); return tween({ targets: it.c, y: it.c.y - 6, duration: 160, yoyo: true }) }))
        return
      }
      let i = items.findIndex(it => it.value === tag(v) || it.value.startsWith(`${v}:`))
      if (i < 0 && Number.isInteger(v) && v >= 0 && v < Math.max(items.length, this.listLen ?? 0)) i = this.slotOf(v)
      const hit = items[i]
      if (hit) await this.visit(hit.c.x, tween)
      if (!hit) { await tween({ targets: items.map(it => it.c), x: "+=2", duration: 50, yoyo: true, repeat: 2 }); return }
      hit.t.setColor(a.ok ? "#4fd97a" : "#ff6b6b"); if (!a.ok) hit.icon.setTint(0xff6b6b)
      hit.chest.play("chest_open")
      const ring = this.add.circle(hit.c.x, hit.c.y, 14, glow, 0.35)
      this.layer.add(ring)
      await tween({ targets: hit.c, y: hit.c.y - 8, duration: 160, yoyo: true })
      if (a.ok) await tween({ targets: ring, scale: 1.8, alpha: 0, duration: 400 })
      ring.destroy()
    }
  }

  // At the goal: open the door and walk through it, or open the chest with gold popping out
  bite(m, tween) {
    m.play("chest_open").setTint(0xff5a5a)
    return tween({ targets: m, scaleX: 0.95, scaleY: 0.65, duration: 90, yoyo: true, repeat: 2 })
  }

  async reachGoal() {
    const goal = this.exitDoor, tween = cfg => new Promise(done => this.tweens.add({ ...cfg, onComplete: done }))
    goal.play(goal.texture.key + "_open")
    if (goal.texture.key === "walldoor") {
      this.player.play("hero_walk")
      await tween({ targets: this.player, y: this.player.y - 26, alpha: 0, duration: 450, delay: 200 })
    } else {
      this.player.setY(this.player.y - 6)
      const gold = this.add.sprite(goal.x, goal.y - 4, "coin").play("coin").setDepth(5)
      this.extra.push(gold)
      await tween({ targets: gold, y: gold.y - 18, alpha: 0, duration: 700, delay: 150 })
    }
  }

  setLights(t) {
    for (const l of this.lights) { const go = lightGreen(l.x, t); for (const p of l.parts) p.setFrame(p.getData("base") + (go ? 0 : 78 * 4)) }
  }
  setHud() {
    const on = this.energy !== null && this.energy !== undefined && this.energy !== Infinity
    this.hud.textContent = on ? `⚡ energy ${this.energy}` : ""
    this.hud.hidden = !on
  }

  /** Plays back the recorded actions. onLog gets each printed line in order. */
  async replay(actions, onLog) {
    const token = (this.token = {})
    const moves = actions.filter(a => a.t === "move").length
    const speed = Math.max(25, Math.min(130, 9000 / Math.max(moves, 1)))
    const tween = cfg => new Promise(done => this.tweens.add({ ...cfg, onComplete: done }))
    // the hero stops at the goal only if no later move, bump or crash follows
    const lastMove = actions.findLastIndex(a => a.t === "move" || a.t === "crash" || a.t === "bump")
    // walking to chests only when there are few data actions; long sorts and searches just light the chests
    const dataActs = actions.filter(a => a.t === "peek" || a.t === "swap" || a.t === "submit").length
    this.stepMs = dataActs <= 24 ? Math.max(60, speed) : 0
    for (const [ai, a] of actions.entries()) {
      if (this.token !== token) return
      if (this.away && !["peek", "swap", "submit", "log", "gate"].includes(a.t)) await this.goHome(tween)
      if (a.t === "move") {
        this.face(a.dir)
        if (this.player.anims.currentAnim?.key !== "hero_walk") this.player.play("hero_walk")
        const x0 = this.player.x, y0 = this.player.y, x1 = px(a.x), y1 = px(a.y)
        // Walk = a small hop from tile to tile
        await tween({ targets: { p: 0 }, p: 1, duration: speed, onUpdate: tw => { const p = tw.progress; this.player.setPosition(x0 + (x1 - x0) * p, y0 + (y1 - y0) * p - Math.sin(p * Math.PI) * 4) } })
        this.player.setPosition(x1, y1)
        if (x1 === this.flag.x && y1 === this.flag.y && ai === lastMove) await this.reachGoal()
        if (a.energy !== Infinity && a.energy !== null) this.energy = a.energy
        this.setLights(a.time); this.setHud()
      } else if (a.t === "wait") {
        this.player.play("hero_idle")
        this.setLights(a.time)
        await tween({ targets: this.player, scaleY: 0.85, duration: speed * 1.5, yoyo: true })
      } else if (a.t === "bump") {
        this.face(a.dir); this.player.play("hero_idle")
        const [dx, dy] = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }[a.dir]
        await tween({ targets: this.player, x: this.player.x + dx * 7, y: this.player.y + dy * 7, duration: 60, yoyo: true })
      } else if (a.t === "take") {
        const o = this.objects[`${a.x},${a.y}`]
        delete this.objects[`${a.x},${a.y}`]
        if (a.energy !== undefined) { this.energy = a.energy; this.setHud() }
        if (o?.getData?.("real")) {
          // the real chest opens and gives a key; every mimic snaps, showing what was avoided
          o.play("chest_open")
          const key = this.add.image(o.x, o.y - 6, "icons", 0).setDepth(9)
          await tween({ targets: key, y: o.y - 26, duration: 350, ease: "Back.Out" })
          tween({ targets: key, alpha: 0, delay: 500, duration: 300 }).then(() => key.destroy())
          for (const m of this.mimics) this.bite(m, tween)
        } else if (o) tween({ targets: o, y: o.y - 12, alpha: 0, duration: 250 }).then(() => o.destroy())
      } else if (a.t === "mimic") {
        const o = this.objects[`${a.x},${a.y}`]
        if (o) await this.bite(o, tween)
      } else if (a.t === "open") {
        const o = this.objects[`${a.x},${a.y}`]
        if (o) await new Promise(done => { o.once("animationcomplete", done); o.play(`${o.getData("key")}_open`) })
      } else if (a.t === "press") {
        this.objects[`${a.x},${a.y}`]?.setFrame(a.on ? LEVER_ON : LEVER_OFF)
        await tween({ targets: this.player, scale: 0.85, duration: 80, yoyo: true })
      } else if (a.t === "gate") {
        for (const o of this.gates) o.play(`${o.getData("key")}_${a.open ? "open" : "close"}`)
      } else if (a.t === "crash") {
        // ran into a wall or water: lurch forward, flash red, collapse
        this.face(a.dir); this.player.play("hero_idle")
        const [dx, dy] = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }[a.dir]
        await tween({ targets: this.player, x: this.player.x + dx * 12, y: this.player.y + dy * 12, duration: 120 })
        this.player.setTint(0xff5050); this.cameras.main.shake(180, 0.006)
        await tween({ targets: this.player, alpha: 0, angle: 90, scale: 0.5, duration: 400 })
        this.player.clearTint().setAngle(0).setScale(1)
      } else if (a.t === "trap") {
        this.player.play("hero_idle")
        await tween({ targets: this.player, alpha: 0, angle: 180, scale: 0.3, duration: 400 })
        this.player.setAngle(0).setScale(1)
      } else if (a.t === "peek" || a.t === "swap") {
        await this.dataAction(a, tween)
      } else if (a.t === "submit") {
        onLog(a.text, a.ok ? "#4fd97a" : "#ff6b6b")
        await this.dataAction(a, tween)
      } else if (a.t === "log") onLog(a.text)
    }
    if (this.token === token) this.player.play("hero_idle")
  }

  face(dir) { this.dir = dir; if (dir === "left") this.player.setFlipX(true); else if (dir === "right") this.player.setFlipX(false) }
  stop() { this.token = null; this.tweens.killAll() }
}

// The level card from the original game: loader wipe after a win, then "Level N" with a loading bar.
// It runs as its own scene on top, so the play camera's zoom does not touch it.
class Transition extends Phaser.Scene {
  constructor() { super({ key: "transition", active: true }) }

  /** Shows the card. onBlack runs while the screen is covered (load the next level then). */
  async run({ win, title, sub, onBlack }) {
    this.children.removeAll(true)
    const wait = ms => new Promise(done => this.time.delayedCall(ms, done))
    const tween = cfg => new Promise(done => this.tweens.add({ ...cfg, onComplete: done }))
    this.cameras.main.setZoom(VIEW / size).setOrigin(0, 0)
    const c = size / 2
    if (win) {
      const wipe = this.add.sprite(c, c, "loader").setDepth(2)
      await new Promise(done => { wipe.once("animationcomplete", done); wipe.play("loader") })
    }
    const card = this.add.container(0, 0).setAlpha(win ? 1 : 0)
    card.add(this.add.rectangle(c, c, size, size, 0x000000))
    card.add(this.add.bitmapText(c, c - 6, "myFont", title, 40).setOrigin(0.5, 1))
    if (sub) card.add(this.add.text(c, c + 4, sub, { fontFamily: "Pixelify Sans, monospace", fontSize: "14px", color: "#c7c7d1" }).setOrigin(0.5, 0).setResolution(3))
    const barW = 220, bar = this.add.graphics()
    card.add(bar)
    this.children.bringToTop(card)
    if (!win) await tween({ targets: card, alpha: 1, duration: 250 })
    this.children.list.filter(o => o.type === "Sprite").forEach(o => o.destroy())
    onBlack?.()
    await tween({
      targets: { p: 0 }, p: 1, duration: 1100,
      onUpdate: t => bar.clear().fillStyle(0xffffff, 1).fillRect(c - barW / 2, c + 40, t.progress * barW, 8),
    })
    await wait(100)
    await tween({ targets: card, alpha: 0, duration: 400 })
    this.children.removeAll(true)
  }
}

export const game = new Phaser.Game({
  type: Phaser.WEBGL,
  width: VIEW,
  height: VIEW,
  canvas,
  backgroundColor,
  pixelArt: true,
  scene: [Play, Transition],
  scale: { mode: Phaser.Scale.NO_CENTER },
})

if (import.meta.env.DEV) window.__game = game // handy for checking renders in dev
export const scene = () => game.scene.getScene("play")
export const transition = opts => game.scene.getScene("transition").run(opts)
