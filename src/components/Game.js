import Phaser from "phaser"
import gameConfig from "./Config.js"
import { lightGreen } from "../engine/world.js"

const { size, cell, canvas, backgroundColor } = gameConfig
const half = cell / 2
const px = v => v * cell + half

// Tile frames in /tiles/map.png (16px tiles, 19 per row)
const GRASS = 20, WATER = 26, ROCKS = [252, 253], COIN = 146
const WATER_RIPPLES = [101, 102, 103], GRASS_TUFTS = [95, 96, 97], DECOR = [194, 195, 196, 194, 195, 213, 214, 215, 216]

class Play extends Phaser.Scene {
  constructor() { super("play") }

  preload() {
    this.load.spritesheet("tiles", "/tiles/map.png", { frameWidth: 16, frameHeight: 16 })
    this.load.spritesheet("player", "/images/player.png", { frameWidth: 16, frameHeight: 16 })
    this.load.spritesheet("target", "/images/target.png", { frameWidth: 40, frameHeight: 60 })
    this.load.spritesheet("loader", "/images/loader.png", { frameWidth: 340, frameHeight: 340 })
    this.load.bitmapFont("myFont", "/fonts/myFont.png", "/fonts/myFont.fnt")
  }

  create() {
    this.makeTextures()
    const anims = [["idle_down", 0], ["idle_left", 4], ["idle_right", 8], ["idle_up", 12], ["run_down", 16], ["run_left", 20], ["run_right", 24], ["run_up", 28]]
    for (const [key, start] of anims) this.anims.create({ key, frames: this.anims.generateFrameNumbers("player", { start, end: start + 3 }), frameRate: key.startsWith("run") ? 10 : 6, repeat: -1 })
    this.anims.create({ key: "loader", frames: this.anims.generateFrameNumbers("loader"), frameRate: 50 })
    this.anims.create({ key: "target", frames: this.anims.generateFrameNumbers("target"), frameRate: 8, repeat: -1 })
    this.layer = this.add.container()
    this.flag = this.add.sprite(0, 0, "target").setScale(0.4).setOrigin(0.5, 0.8).play("target").setDepth(2)
    this.player = this.add.sprite(0, 0, "player").play("idle_down").setDepth(3)
    this.hud = document.querySelector(".hud")
    this.game.events.emit("play-ready")
  }

  // Small pixel textures for the tiles the tileset does not have
  makeTextures() {
    const g = this.add.graphics()
    const tex = (key, draw) => { g.clear(); draw(g); g.generateTexture(key, 16, 16) }
    tex("key", g => { g.fillStyle(0xffd23f); g.fillCircle(5, 8, 3.5); g.fillRect(7, 7, 7, 2); g.fillRect(11, 9, 2, 3); g.fillStyle(0x7a5c00); g.fillCircle(5, 8, 1.3) })
    tex("door", g => { g.fillStyle(0x6b3e1f); g.fillRect(2, 1, 12, 15); g.fillStyle(0x8b5a2b); g.fillRect(4, 3, 8, 11); g.fillStyle(0xffd23f); g.fillRect(10, 8, 2, 2) })
    tex("gate", g => { g.fillStyle(0x50505c); g.fillRect(0, 2, 16, 2); g.fillRect(0, 13, 16, 2); for (let x = 1; x < 16; x += 4) g.fillRect(x, 2, 2, 13) })
    tex("gate_open", g => { g.lineStyle(1, 0x50505c, 0.6); g.strokeRect(0.5, 2.5, 15, 12) })
    tex("switch_off", g => { g.fillStyle(0x333340); g.fillRoundedRect(2, 4, 12, 8, 3); g.fillStyle(0xd94f4f); g.fillCircle(6, 8, 3) })
    tex("switch_on", g => { g.fillStyle(0x333340); g.fillRoundedRect(2, 4, 12, 8, 3); g.fillStyle(0x4fd97a); g.fillCircle(10, 8, 3) })
    tex("trap", g => { g.fillStyle(0x3a3a3a); g.fillRect(1, 1, 14, 14); g.fillStyle(0xcfcfcf); for (const [x, y] of [[3, 12], [8, 12], [13, 12], [5, 7], [11, 7]]) g.fillTriangle(x - 2, y + 2, x + 2, y + 2, x, y - 3) })
    tex("energy", g => { g.fillStyle(0x2a6fdb); g.fillRoundedRect(3, 2, 10, 13, 2); g.fillStyle(0xffe14d); g.fillTriangle(9, 3, 5, 9, 8, 9); g.fillTriangle(8, 8, 11, 8, 7, 14) })
    tex("light_green", g => { g.fillStyle(0x222228); g.fillRoundedRect(4, 1, 8, 14, 2); g.fillStyle(0x553333); g.fillCircle(8, 5, 2.5); g.fillStyle(0x4fd97a); g.fillCircle(8, 11, 2.5) })
    tex("light_red", g => { g.fillStyle(0x222228); g.fillRoundedRect(4, 1, 8, 14, 2); g.fillStyle(0xff4d4d); g.fillCircle(8, 5, 2.5); g.fillStyle(0x335533); g.fillCircle(8, 11, 2.5) })
    g.destroy()
  }

  /** Draws the level as it is before the code runs. */
  show(snap) {
    this.tweens.killAll()
    this.layer.removeAll(true)
    this.objects = {}
    this.lights = []
    const add = (o, x, y) => { this.layer.add(o); if (x !== undefined) this.objects[`${x},${y}`] = o; return o }
    this.drawTerrain(snap.grid, add)
    snap.grid.forEach((row, y) => row.forEach((c, x) => {
      if (c === "R") add(this.add.image(px(x), px(y), "tiles", ROCKS[(x + y) % 2]), x, y)
      else if (c === "C" || (c >= "1" && c <= "9")) {
        const coin = this.add.container(px(x), px(y), [this.add.image(0, 0, "tiles", COIN)])
        if (c !== "C") coin.add(this.add.text(3, 1, c, { fontFamily: "monospace", fontSize: "9px", color: "#fff", stroke: "#000", strokeThickness: 2 }).setResolution(4))
        add(coin, x, y)
      }
      else if (c === "K") add(this.add.image(px(x), px(y), "key"), x, y)
      else if (c === "D") add(this.add.image(px(x), px(y), "door"), x, y)
      else if (c === "G") add(this.add.image(px(x), px(y), snap.gateOpen ? "gate_open" : "gate"), x, y)
      else if (c === "S") add(this.add.image(px(x), px(y), snap.switches[`${x},${y}`] ? "switch_on" : "switch_off"), x, y)
      else if (c === "T") add(this.add.image(px(x), px(y), "trap"), x, y)
      else if (c === "E") add(this.add.image(px(x), px(y), "energy"), x, y)
      else if (c === "L") this.lights.push({ x, img: add(this.add.image(px(x), px(y), "light_red"), x, y) })
    }))
    this.gates = Object.entries(this.objects).filter(([k]) => { const [x, y] = k.split(",").map(Number); return snap.grid[y][x] === "G" }).map(([, o]) => o)
    this.setLights(0)
    this.flag.setPosition(px(snap.flag.x), px(snap.flag.y))
    this.player.setPosition(px(snap.start.x), px(snap.start.y)).setAlpha(1).play("idle_down")
    this.dir = "down"
    this.energy = snap.energy
    this.setHud()
    // Zoom the camera onto the map so small levels fill the canvas
    const cam = this.cameras.main
    cam.setZoom(Math.min(3, 20 / (snap.w + 1), 20 / (snap.h + 1)))
    cam.roundPixels = true
    cam.centerOn((snap.ox + snap.w / 2) * cell, (snap.oy + snap.h / 2) * cell)
  }

  // Grass island with shore foam, a soft cliff on south edges, tile variants, small decor and grid lines
  drawTerrain(grid, add) {
    const land = (x, y) => (grid[y]?.[x] ?? "#") !== "#"
    const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0
    const g = this.add.graphics()
    grid.forEach((row, y) => row.forEach((c, x) => {
      const h = hash(x, y) % 100
      if (c === "#") {
        add(this.add.image(px(x), px(y), "tiles", h < 5 ? WATER_RIPPLES[h % 3] : WATER))
        return
      }
      add(this.add.image(px(x), px(y), "tiles", h < 8 && c === "." ? GRASS_TUFTS[h % 3] : GRASS))
      if (c === "." && h >= 8 && h < 24) add(this.add.image(px(x), px(y), "tiles", DECOR[h % DECOR.length]).setAlpha(0.9))
    }))
    // Shore: foam where water meets land, a dirt cliff under land that has water below it
    grid.forEach((row, y) => row.forEach((c, x) => {
      if (c !== "#") return
      const X = x * cell, Y = y * cell
      if (land(x, y - 1)) { g.fillStyle(0x7a4f2a, 1).fillRect(X, Y, cell, 4); g.fillStyle(0x5a3a1e, 1).fillRect(X, Y + 3, cell, 1); g.fillStyle(0xd8f4ff, 0.8).fillRect(X, Y + 4, cell, 1) }
      if (land(x, y + 1)) g.fillStyle(0xd8f4ff, 0.7).fillRect(X, Y + cell - 1, cell, 1)
      if (land(x - 1, y)) g.fillStyle(0xd8f4ff, 0.7).fillRect(X, Y, 1, cell)
      if (land(x + 1, y)) g.fillStyle(0xd8f4ff, 0.7).fillRect(X + cell - 1, Y, 1, cell)
    }))
    // Grid lines on land, like the original board
    g.lineStyle(1, 0x000000, 0.13)
    grid.forEach((row, y) => row.forEach((c, x) => { if (c !== "#") g.strokeRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1) }))
    add(g)
  }

  setLights(t) { for (const l of this.lights) l.img.setTexture(lightGreen(l.x, t) ? "light_green" : "light_red") }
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
        if (a.dir !== this.dir || !this.player.anims.currentAnim?.key.startsWith("run")) { this.dir = a.dir; this.player.play(`run_${a.dir}`) }
        await tween({ targets: this.player, x: px(a.x), y: px(a.y), duration: speed })
        if (a.energy !== Infinity && a.energy !== null) this.energy = a.energy
        this.setLights(a.time); this.setHud()
      } else if (a.t === "wait") {
        this.player.play(`idle_${this.dir}`)
        this.setLights(a.time)
        await tween({ targets: this.player, scaleY: 0.85, duration: speed * 1.5, yoyo: true })
      } else if (a.t === "bump") {
        this.player.play(`idle_${a.dir}`)
        const [dx, dy] = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }[a.dir]
        await tween({ targets: this.player, x: this.player.x + dx * 4, y: this.player.y + dy * 4, duration: 60, yoyo: true })
      } else if (a.t === "take") {
        const o = this.objects[`${a.x},${a.y}`]
        delete this.objects[`${a.x},${a.y}`]
        if (a.energy !== undefined) { this.energy = a.energy; this.setHud() }
        if (o) tween({ targets: o, y: o.y - 8, alpha: 0, duration: 250 }).then(() => o.destroy())
      } else if (a.t === "open") {
        const o = this.objects[`${a.x},${a.y}`]
        if (o) await tween({ targets: o, alpha: 0, scaleX: 0.2, duration: 200 })
      } else if (a.t === "press") {
        this.objects[`${a.x},${a.y}`]?.setTexture(a.on ? "switch_on" : "switch_off")
        await tween({ targets: this.player, scale: 0.85, duration: 80, yoyo: true })
      } else if (a.t === "gate") {
        for (const o of this.gates) o.setTexture(a.open ? "gate_open" : "gate")
      } else if (a.t === "trap") {
        this.player.play(`idle_${this.dir}`)
        await tween({ targets: this.player, alpha: 0, angle: 180, scale: 0.3, duration: 400 })
        this.player.setAngle(0).setScale(1)
      } else if (a.t === "submit") {
        onLog(a.text, a.ok ? "#4fd97a" : "#ff6b6b")
      } else if (a.t === "log") onLog(a.text)
    }
    if (this.token === token) this.player.play(`idle_${this.dir}`)
  }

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
  width: size,
  height: size,
  canvas,
  backgroundColor,
  pixelArt: true,
  scene: [Play, Transition],
  scale: { mode: Phaser.Scale.NO_CENTER },
})

export const scene = () => game.scene.getScene("play")
export const transition = opts => game.scene.getScene("transition").run(opts)
