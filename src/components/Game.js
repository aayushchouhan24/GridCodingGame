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
const HERO = 0 // knight; frame HERO + 14 is its second idle frame
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0
const blocked = (grid, x, y) => (grid[y]?.[x] ?? "#") === "#"
// A door or gate is seen from the side when its corridor runs left-right (no walls left and right of it)
const sideways = (grid, x, y) => !(blocked(grid, x - 1, y) && blocked(grid, x + 1, y))
const frontDoor = (grid, x, y) => "DG".includes(grid[y]?.[x]) && !sideways(grid, x, y)

class Play extends Phaser.Scene {
  constructor() { super("play") }

  preload() {
    const sheet = (key, file) => this.load.spritesheet(key, `/dungeon/${file}.png`, { frameWidth: 16, frameHeight: 16 })
    sheet("walls", "walls"); sheet("objects", "objects"); sheet("traps", "traps")
    sheet("doors", "doors"); sheet("heroes", "heroes")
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
    // Trap holes in the floor; the spikes pop up and sink back, like the tileset demo
    const pop = [...Array(16).fill(0), 1, 2, 3, 4, 4, 4, 3, 2, 1] // mostly holes, a short burst of spikes
    for (const [k, base] of Object.entries(TRAP)) anim(`spikes_${k}`, "traps", pop.map(i => base + 78 * i), 8)
    for (const k of ["door", "gate", "door_side", "gate_side"]) {
      anim(`${k}_open`, k, [0, 1, 2, 3, 4], 14, 0)
      anim(`${k}_close`, k, [4, 3, 2, 1, 0], 14, 0)
    }
    this.anims.create({ key: "loader", frames: this.anims.generateFrameNumbers("loader"), frameRate: 50 })
    this.layer = this.add.container()
    // The goal is an exit door with a torch on each side; it opens when the hero reaches it
    this.flag = this.add.container(0, 0, [
      this.add.sprite(-22, -14, "torch").play("torch"), this.add.sprite(22, -14, "torch").play({ key: "torch", startFrame: 3 }),
      this.add.sprite(0, -8, "exit", 0),
    ]).setDepth(2)
    this.exitDoor = this.flag.list[2]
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
      if (c === "R") add(this.add.image(X, Y, "props", 1 + (hash(x, y) % 6)), x, y)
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
    this.exitDoor.setFrame(0)
    this.player.setPosition(px(snap.start.x), px(snap.start.y)).setAlpha(1).setFlipX(false).play("hero_idle")
    this.dir = "down"
    this.energy = snap.energy
    this.setHud()
    // Zoom the camera onto the map so small levels fill the canvas
    const cam = this.cameras.main
    cam.setZoom(Math.min(3, VIEW / CELL / (snap.w + 1), VIEW / CELL / (snap.h + 1)))
    cam.roundPixels = true
    if (!this.vignette && cam.postFX) this.vignette = cam.postFX.addVignette(0.5, 0.5, 0.95, 0.35)
    cam.centerOn((snap.ox + snap.w / 2) * CELL, (snap.oy + snap.h / 2) * CELL)
  }

  // Each cell is 2x2 tiles, laid out like the tileset's demo map:
  // - outside the map: the dark void, with a tall brick face where it borders floor and a stone rim on its sides
  // - walls inside the map stand on the floor: a stone pillar in a one-wide vertical run, else a brick block
  // - floor: light stone, with the tileset's border where it meets the void
  drawTerrain(snap, add) {
    const { grid, ox, oy, w, h: mh } = snap
    const open = (x, y) => (grid[y]?.[x] ?? "#") !== "#"
    const inside = (x, y) => x >= ox && x < ox + w && y >= oy && y < oy + mh
    // Thick wall (part of a 2x2 wall square, or outside the map) draws as the dark mass with a brick face
    const wall2 = (x, y) => !open(x, y) && !open(x + 1, y) && !open(x, y + 1) && !open(x + 1, y + 1)
    const isVoid = (x, y) => !open(x, y) && (!inside(x, y) || wall2(x, y) || wall2(x - 1, y) || wall2(x, y - 1) || wall2(x - 1, y - 1))
    const clear = (x, y) => !isVoid(x, y) // floor, or a thin wall standing on floor
    const pillar = (x, y) => !open(x, y) && !isVoid(x, y) && open(x - 1, y) && open(x + 1, y) && (!open(x, y - 1) || !open(x, y + 1))
    const voidFace = (x, y) => isVoid(x, y) && clear(x, y + 1)
    const tile = (tx, ty, frame) => add(this.add.image(tx * 16 + 8, ty * 16 + 8, "walls", frame))
    const ends = (l, r, row) => [l ? row[1] : row[0], r ? row[1] : row[2]]
    const g = this.add.graphics()
    const deco = []
    const floor = (x, y) => {
      const l = isVoid(x - 1, y), r = isVoid(x + 1, y), d = isVoid(x, y + 1)
      tile(x * 2, y * 2, l ? 137 : FLOOR)
      tile(x * 2 + 1, y * 2, r ? 139 : FLOOR)
      tile(x * 2, y * 2 + 1, d ? (l ? 154 : 155) : l ? 137 : FLOOR)
      tile(x * 2 + 1, y * 2 + 1, d ? (r ? 156 : 155) : r ? 139 : FLOOR)
    }
    grid.forEach((row, y) => row.forEach((c, x) => {
      const h = hash(x, y) % 100, tx = x * 2, ty = y * 2
      if (c !== "#") { floor(x, y); return }
      if (!isVoid(x, y)) {
        floor(x, y)
        if (open(x - 1, y) && open(x + 1, y) && open(x, y - 1) && open(x, y + 1)) {
          // A lone wall cell: furniture instead of a tiny block (it still blocks the way)
          add(this.add.image(px(x), px(y), "props", h % 8))
          return
        }
        if (pillar(x, y)) {
          const up = !open(x, y - 1), down = !open(x, y + 1)
          add(this.add.image(px(x), ty * 16 + 8, "walls", up ? 291 : 274))
          add(this.add.image(px(x), ty * 16 + 24, "walls", down ? 291 : 376))
          if (!down) add(this.add.image(px(x), ty * 16 + 40, "walls", 393))
          return
        }
        // Free-standing brick block; rounded caps where it ends on floor
        const L = !open(x - 1, y) && !pillar(x - 1, y), R = !open(x + 1, y) && !pillar(x + 1, y)
        const [t1, t2] = ends(L, R, [306, 307, 310]), [b1, b2] = ends(L, R, [340, 341, 344])
        tile(tx, ty, t1); tile(tx + 1, ty, t2); tile(tx, ty + 1, b1); tile(tx + 1, ty + 1, b2)
        if (L && R && open(x, y + 1) && h < 12) deco.push(["torch", px(x), px(y) - 2])
        else if (L && R && open(x, y + 1) && h < 18) deco.push(["shield", px(x), px(y) + 2])
        return
      }
      if (voidFace(x, y)) {
        const [a, b] = ends(voidFace(x - 1, y), voidFace(x + 1, y), [86, 87, 88])
        tile(tx, ty + 1, a); tile(tx + 1, ty + 1, b)
        const [c1, c2] = ends(voidFace(x - 1, y), voidFace(x + 1, y), [69, 70, 71])
        tile(tx, ty, c1); tile(tx + 1, ty, c2)
        if (voidFace(x - 1, y) && voidFace(x + 1, y)) {
          if (h < 14) deco.push(["torch", px(x), px(y) - 4])
          else if (h < 26) deco.push(["niche", tx, ty])
          else if (h < 34) deco.push(["window", tx, ty])
          else if (h < 40) deco.push(["shield", px(x), px(y)])
        }
        return
      }
      // Dark void; the row above a brick face is the face's ledge, sides touching floor get the stone rim
      const l = clear(x - 1, y), r = clear(x + 1, y), u = clear(x, y - 1)
      tile(tx, ty, u ? (l ? 18 : 19) : l ? 35 : 36)
      tile(tx + 1, ty, u ? (r ? 20 : 19) : r ? 37 : 36)
      if (voidFace(x, y + 1)) {
        const [a, b] = ends(voidFace(x - 1, y + 1) && !l, voidFace(x + 1, y + 1) && !r, [52, 53, 54])
        tile(tx, ty + 1, a); tile(tx + 1, ty + 1, b)
      } else { tile(tx, ty + 1, l ? 35 : 36); tile(tx + 1, ty + 1, r ? 37 : 36) }
    }))
    // Shadow on the floor under the void's wall face, and very faint cell lines so steps are easy to count
    grid.forEach((row, y) => row.forEach((c, x) => { if (c !== "#" && voidFace(x, y - 1)) g.fillStyle(0x000000, 0.25).fillRect(x * CELL, y * CELL, CELL, 4) }))
    g.lineStyle(1, 0x000000, 0.05)
    grid.forEach((row, y) => row.forEach((c, x) => { if (inside(x, y) && c !== "#") g.strokeRect(x * CELL + 0.5, y * CELL + 0.5, CELL - 1, CELL - 1) }))
    add(g)
    for (const [kind, X, Y] of deco) {
      if (kind === "torch") add(this.add.sprite(X, Y, "torch").play({ key: "torch", startFrame: (X + Y) % 6 }))
      else if (kind === "shield") add(this.add.image(X, Y, "objects", 174 + ((X + Y) % 2)))
      else if (kind === "window") { tile(X, Y, 456); tile(X + 1, Y, 457); tile(X, Y + 1, 473); tile(X + 1, Y + 1, 474) } // barred arch
      else { // arched wall niche with candles
        tile(X, Y, 442); tile(X + 1, Y, 443); tile(X, Y + 1, 459); tile(X + 1, Y + 1, 460)
        add(this.add.sprite(X * 16 + 16, Y * 16 + 18, "candles").play({ key: "candles", startFrame: (X + Y) % 3 }))
      }
    }
  }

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
        if (x1 === this.flag.x && y1 === this.flag.y) this.exitDoor.play("exit_open")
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

export const scene = () => game.scene.getScene("play")
export const transition = opts => game.scene.getScene("transition").run(opts)
