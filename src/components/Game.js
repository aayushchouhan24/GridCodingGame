import Phaser from "phaser"
import gameConfig from "./Config.js"
import { lightGreen } from "../engine/world.js"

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
const PROP = 0.75 // crates and barrels drawn a bit smaller than a cell, so they sit next to the hero's size
const HERO = 0 // knight; frame HERO + 14 is its second idle frame
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0
const blocked = (grid, x, y) => (grid[y]?.[x] ?? "#") === "#"
// A door or gate is seen from the side when its corridor runs left-right (no walls left and right of it)
const sideways = (grid, x, y) => !(blocked(grid, x - 1, y) && blocked(grid, x + 1, y))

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
    this.load.spritesheet("props", "/dungeon/props.png", { frameWidth: 32, frameHeight: 32 })
    this.load.spritesheet("candles", "/dungeon/candles.png", { frameWidth: 32, frameHeight: 32 })
    this.load.spritesheet("exit", "/dungeon/exit.png", { frameWidth: 32, frameHeight: 48 })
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
    const add = (o, x, y) => { this.layer.add(o); if (x !== undefined) this.objects[`${x},${y}`] = o; return o }
    this.drawTerrain(snap, add)
    snap.grid.forEach((row, y) => row.forEach((c, x) => {
      const X = px(x), Y = px(y)
      if (c === "R") add(this.add.image(X, Y + 2, "props", 1 + (hash(x, y) % 6)).setScale(PROP), x, y)
      else if (c === "C" || (c >= "1" && c <= "9")) {
        const coin = this.add.container(X, Y, [this.add.sprite(0, 0, "coin").play({ key: "coin", startFrame: hash(x, y) % 4 })])
        if (c !== "C") coin.add(this.add.text(3, 1, c, { fontFamily: "monospace", fontSize: "9px", color: "#fff", stroke: "#000", strokeThickness: 2 }).setResolution(4))
        add(coin, x, y)
      }
      else if (c === "K") add(this.add.image(X, Y, "objects", KEY), x, y)
      else if (c === "D" || c === "G") {
        // You pass a front door going up/down; in a left-right corridor it is seen from the side
        const side = sideways(snap.grid, x, y), key = (c === "D" ? "door" : "gate") + (side ? "_side" : "")
        add(this.add.sprite(X, Y, key, c === "G" && snap.gateOpen ? 4 : 0).setData("key", key), x, y)
      }
      else if (c === "S") add(this.add.image(X, Y, "doors", snap.switches[`${x},${y}`] ? LEVER_ON : LEVER_OFF), x, y)
      else if (c === "T") add(this.add.container(X, Y, [["tipl", -8, -20], ["tipr", 8, -20], ["tl", -8, -4], ["tr", 8, -4], ["bl", -8, 12], ["br", 8, 12]].map(([k, dx, dy]) => this.add.sprite(dx, dy, "traps", TRAP[k]).play(`spikes_${k}`))), x, y)
      else if (c === "E") add(this.add.sprite(X, Y, "flask").play("flask"), x, y)
      else if (c === "L") {
        // A fire grate: burning = red light (blocked), out = green light (go)
        const base = this.add.graphics().fillStyle(0x2a2833).fillRect(X - 7, Y + 2, 14, 8).lineStyle(1, 0x6d6a85).strokeRect(X - 6.5, Y + 2.5, 13, 7)
        const flame = this.add.sprite(X, Y - 2, "brazier").play("brazier")
        const ready = this.add.circle(X, Y + 6, 2, 0x4fd97a)
        add(base); add(flame); add(ready, x, y)
        this.lights.push({ x, flame, ready })
      }
    }))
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
    cam.centerOn((snap.ox + snap.w / 2) * CELL, (snap.oy + snap.h / 2 - 0.5) * CELL) // a little extra room for the wall above
  }

  // Each cell is 2x2 tiles, laid out like the tileset's demo map. Every blocked cell near the path becomes one of:
  // - wall: the dark mass with a tall brick face, where it stands behind a floor (above it)
  // - water: a pool with stone lips around it and a brick drop with foam under floor that overhangs it
  // - props: a crate, barrel or vase pile, for a blocked spot too small to be a pool
  // One step further is a bank of floor with crates and barrels, out of reach across the water; then the dark void. The puzzle is the same: all of these block the hero.
  drawTerrain(snap, add) {
    const { grid, ox, oy, w, h: mh } = snap
    const open = (x, y) => (grid[y]?.[x] ?? "#") !== "#"
    // Draw what the camera sees around the map
    const span = VIEW / CELL / this.zoomFor(snap), RX = Math.ceil((span - w) / 2) + 1, RY = Math.ceil((span - mh) / 2) + 1
    const X0 = ox - RX, X1 = ox + w + RX, Y0 = oy - RY, Y1 = oy + mh + RY
    const near = (x, y, d) => { for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (open(x + i, y + j)) return true; return false }
    // Face, ledge, or the row above the ledge of a wall that stands behind a floor
    const behind = (x, y) => {
      let k = y + 1
      while (k <= y + 3 && !open(x, k)) k++
      return k <= y + 3 && open(x, k) && !open(x, k - 2)
    }
    const kind = {}
    const key = (x, y) => `${x},${y}`
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) if (!open(x, y)) kind[key(x, y)] = behind(x, y) ? "v" : near(x, y, 1) ? "c" : near(x, y, 2) ? "f" : "v"
    // Group the candidates: big groups are pools, tiny ones are prop piles
    for (const k0 of Object.keys(kind)) {
      if (kind[k0] !== "c") continue
      const group = [k0], seen = new Set(group)
      for (let i = 0; i < group.length; i++) {
        const [x, y] = group[i].split(",").map(Number)
        for (const n of [key(x + 1, y), key(x - 1, y), key(x, y + 1), key(x, y - 1)]) if (kind[n] === "c" && !seen.has(n)) { seen.add(n); group.push(n) }
      }
      for (const k of group) kind[k] = group.length <= 2 ? "p" : "w"
    }
    // The exit is a door in the wall above the goal: make that spot wall if it is water or props
    const fx = snap.flag.x, fy = snap.flag.y
    if (kind[key(fx, fy - 1)]) for (const y of [fy - 1, fy - 2]) if (kind[key(fx, y)]) kind[key(fx, y)] = "v"
    const water = (x, y) => kind[key(x, y)] === "w"
    const isVoid = (x, y) => !open(x, y) && (kind[key(x, y)] ?? "v") === "v"
    const clear = (x, y) => !isVoid(x, y)
    const voidFace = (x, y) => isVoid(x, y) && clear(x, y + 1)
    let tint = 0xffffff // the far bank is drawn darker so it never reads as part of the path
    const tile = (tx, ty, frame) => add(this.add.image(tx * 16 + 8, ty * 16 + 8, "walls", frame).setTint(tint))
    // Shore and drop tiles foam in 3 frames; column c of the water sheet, see public/dungeon/water.png
    const shore = (tx, ty, c) => add(this.add.sprite(tx * 16 + 8, ty * 16 + 8, "water", c).setTint(tint).play({ key: `shore${c}`, startFrame: (tx + ty) % 3 }))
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
    const floor = (x, y) => {
      const l = isVoid(x - 1, y), r = isVoid(x + 1, y), d = isVoid(x, y + 1)
      const n = water(x, y - 1) && "n", s = water(x, y + 1) && "s", wl = water(x - 1, y) && "w", wr = water(x + 1, y) && "e"
      const tx = x * 2, ty = y * 2
      sub(tx, ty, n, wl, !n && !wl && water(x - 1, y - 1) && "tl", l ? 137 : FLOOR)
      sub(tx + 1, ty, n, wr, !n && !wr && water(x + 1, y - 1) && "tr", r ? 139 : FLOOR)
      sub(tx, ty + 1, s, wl, !s && !wl && water(x - 1, y + 1) && "bl", d ? (l ? 154 : 155) : l ? 137 : FLOOR)
      sub(tx + 1, ty + 1, s, wr, !s && !wr && water(x + 1, y + 1) && "br", d ? (r ? 156 : 155) : r ? 139 : FLOOR)
    }
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
      const h = hash(x, y) % 100, tx = x * 2, ty = y * 2, k = kind[key(x, y)]
      if (!k) { floor(x, y); continue }
      if (k === "p") { floor(x, y); deco.push(["prop", x, y, h % 8]); continue }
      if (k === "f") { // far bank, across the water
        tint = 0x8d91a6; floor(x, y); tint = 0xffffff
        if (h < 60) deco.push(["prop", x, y, h % 8])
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
    g.lineStyle(1, 0x000000, 0.05)
    grid.forEach((row, y) => row.forEach((c, x) => { if (c !== "#") g.strokeRect(x * CELL + 0.5, y * CELL + 0.5, CELL - 1, CELL - 1) }))
    add(g)
    // Exit: a door set in the wall above the goal, or stairs down when the goal has floor above it
    if (voidFace(fx, fy - 1)) this.exitDoor = add(this.add.sprite(px(fx), fy * CELL - 24, "exit", 0))
    else { this.exitDoor = null; tile(fx * 2, fy * 2, 180); tile(fx * 2 + 1, fy * 2, 181); tile(fx * 2, fy * 2 + 1, 197); tile(fx * 2 + 1, fy * 2 + 1, 198) }
    for (const [kind, X, Y, f] of deco) {
      if (kind === "prop") add(this.add.image(px(X), px(Y) + 2, "props", f).setScale(PROP))
      else if (kind === "torch") add(this.add.sprite(X, Y, "torch").play({ key: "torch", startFrame: (X + Y) % 6 }))
      else if (kind === "shield") add(this.add.image(X, Y, "objects", 174 + ((X + Y) % 2)))
      else if (kind === "window") { tile(X, Y, 456); tile(X + 1, Y, 457); tile(X, Y + 1, 473); tile(X + 1, Y + 1, 474) } // barred arch
      else { // arched wall niche with candles
        tile(X, Y, 442); tile(X + 1, Y, 443); tile(X, Y + 1, 459); tile(X + 1, Y + 1, 460)
        add(this.add.sprite(X * 16 + 16, Y * 16 + 18, "candles").play({ key: "candles", startFrame: (X + Y) % 3 }))
      }
    }
  }

  // Frame at least a small room around the path, so a short corridor sits in its surroundings
  zoomFor(snap) { return Math.min(2.5, VIEW / CELL / Math.max(snap.w + 2, 10), VIEW / CELL / Math.max(snap.h + 3, 8)) }

  setLights(t) {
    for (const l of this.lights) { const go = lightGreen(l.x, t); l.flame.setVisible(!go); l.ready.setVisible(go) }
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
    for (const a of actions) {
      if (this.token !== token) return
      if (a.t === "move") {
        this.face(a.dir)
        if (this.player.anims.currentAnim?.key !== "hero_walk") this.player.play("hero_walk")
        const x0 = this.player.x, y0 = this.player.y, x1 = px(a.x), y1 = px(a.y)
        // Walk = a small hop from tile to tile
        await tween({ targets: { p: 0 }, p: 1, duration: speed, onUpdate: tw => { const p = tw.progress; this.player.setPosition(x0 + (x1 - x0) * p, y0 + (y1 - y0) * p - Math.sin(p * Math.PI) * 4) } })
        this.player.setPosition(x1, y1)
        if (x1 === this.flag.x && y1 === this.flag.y) this.exitDoor?.play("exit_open")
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
        if (o) tween({ targets: o, y: o.y - 12, alpha: 0, duration: 250 }).then(() => o.destroy())
      } else if (a.t === "open") {
        const o = this.objects[`${a.x},${a.y}`]
        if (o) await new Promise(done => { o.once("animationcomplete", done); o.play(`${o.getData("key")}_open`) })
      } else if (a.t === "press") {
        this.objects[`${a.x},${a.y}`]?.setFrame(a.on ? LEVER_ON : LEVER_OFF)
        await tween({ targets: this.player, scale: 0.85, duration: 80, yoyo: true })
      } else if (a.t === "gate") {
        for (const o of this.gates) o.play(`${o.getData("key")}_${a.open ? "open" : "close"}`)
      } else if (a.t === "trap") {
        this.player.play("hero_idle")
        await tween({ targets: this.player, alpha: 0, angle: 180, scale: 0.3, duration: 400 })
        this.player.setAngle(0).setScale(1)
      } else if (a.t === "submit") {
        onLog(a.text, a.ok ? "#4fd97a" : "#ff6b6b")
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
