import Phaser from "phaser"
import gameConfig from "./Config.js"
import { consoleBox, editor, log } from "./Editor.js"
import Compiler from "../compiler/Compiler.js"
import { levelData } from "./LevelData.js"
import { evaluate } from "mathjs"


let player = null, target = null
let gameOver = true
let running = false
let direction = "down"
let currentLevel = 0

let positions = {
  player: { x: 0, y: 0 },
  target: { x: 0, y: 0 },
}

const { cell, cellCenter, size, playerSpeed, debug } = gameConfig
const runButton = document.querySelector('.runButton')
const compiler = new Compiler()

const setPositions = (data) => {

  if (data) {
    const { targetPosition, playerPosition } = data
    positions.player = playerPosition
    positions.target = targetPosition
  }

  player.setPosition((positions.player.x * cell) + cellCenter, (positions.player.y * cell) + cellCenter)
  target.setPosition((positions.target.x * cell) + cellCenter, (positions.target.y * cell) + cellCenter)
}


const createLevel = data => {
  return class Level1 extends BaseLevel {
    constructor() {
      super(`level-${data.level}`)
    }

    preload() {
      this.load.tilemapTiledJSON(data.map, `/levels/${data.map}.json`)
    }

    create() {

      super.create()

      consoleBox.setValue("")
      currentLevel = data.level - 1

      data.instructions.forEach(([text, color]) => { log(text, color) })

      setPositions(data)

      const map = this.make.tilemap({ key: data.map })
      const tileset = map.addTilesetImage("map", "tiles")

      const base = map.createLayer("base", tileset, 0, 0).setDepth(-1)
      const items = map.createLayer("items", tileset, 0, 0)
      const above = map.createLayer("above", tileset, 0, 0).setDepth(2)

      base.setCollisionByProperty({ collision: true })
      items.setCollisionByProperty({ collision: true })

      this.physics.add.collider(player, base, this.handleCollision)
      this.physics.add.collider(player, items, this.handleCollision)

      if (debug) {
        this.debugGraphics = this.add.graphics().setAlpha(0.75)
        base.renderDebug(this.debugGraphics, { tileColor: null, collidingTileColor: new Phaser.Display.Color(243, 134, 48, 255), faceColor: new Phaser.Display.Color(40, 39, 37, 255) })
        items.renderDebug(this.debugGraphics, { tileColor: null, collidingTileColor: new Phaser.Display.Color(243, 134, 48, 255), faceColor: new Phaser.Display.Color(40, 39, 37, 255) })
      }


      this.physics.world.on("worldbounds", this.handleCollision)

      let overlapStartTime = null

      this.physics.add.overlap(player, target, () => {
        if (gameOver) return

        const p = this.getBounds(player)
        const t = this.getBounds(target)

        if (p.l <= t.l && p.r <= t.r && p.t >= t.t && p.b <= t.b) {
          overlapStartTime ||= this.time.now
          if (this.time.now - overlapStartTime >= 500) this.levelCleared()
        } else overlapStartTime = null
      })
    }

    getBounds(obj) {
      const { left, right, top, bottom } = obj.getBounds()
      return { l: parseInt(left), r: parseInt(right), t: parseInt(top), b: parseInt(bottom) }
    }

    levelCleared() {
      gameOver = true
      running = false
      runButton.classList.add("active")

      editor.setValue("")

      this.add.sprite(size / 2, size / 2).play(`loader`)
      this.time.delayedCall(500, () => {
        this.scene.start('LevelLoaderScene', { levelNumber: data.level + 1 })
      })
    }

  }
}

class BaseLevel extends Phaser.Scene {
  constructor(key) {
    super(key)
  }

  create() {
    gameOver = false
    runButton.classList.remove("active")

    this.add.image(0, 0, "grid").setOrigin(0, 0).setDisplaySize(size, size)
    this.physics.world.setBounds(0, 0, size, size)

    this.addFunctions()
    this.createPlayer()
    this.createtarget()
  }

  addFunctions() {
    ["left", "right", "up", "down"].forEach((dir, i) => compiler.addFunction(dir, async ([value]) => await this.move(value, [-1, 1, 0, 0][i], [0, 0, -1, 1][i])))
    compiler.addFunction("player", () => evaluate(`[${player.x}, ${player.y}]`))
  }

  createPlayer() {
    const animations = [
      { key: "idle_down", start: 0, end: 3 },
      { key: "idle_left", start: 4, end: 7 },
      { key: "idle_right", start: 8, end: 11 },
      { key: "idle_up", start: 12, end: 15 },
      { key: "run_down", start: 16, end: 19 },
      { key: "run_left", start: 20, end: 23 },
      { key: "run_right", start: 24, end: 27 },
      { key: "run_up", start: 28, end: 31 },
    ]

    animations.forEach(({ key, start, end }) => {
      if (!this.anims.exists(key)) {
        this.anims.create({
          key,
          frames: this.anims.generateFrameNumbers("player", { start, end }),
          frameRate: 6,
          repeat: -1,
          showOnStart: true,
        })
      }
    })

    player = this.add.sprite(0, 0).setOrigin(0.5, 0.5).play(`idle_${direction}`)
    this.physics.add.existing(player)
    player.body.setCollideWorldBounds(true)
    player.body.setSize(10, 10)
    player.body.onWorldBounds = true
  }

  createtarget() {
    if (!this.anims.exists("target")) this.anims.create({ key: "target", frames: this.anims.generateFrameNumbers("target"), frameRate: 8, repeat: -1 })
    target = this.add.sprite(0, 0, "target").setScale(0.4).play(`target`)
    this.physics.add.existing(target)
    target.body.setCollideWorldBounds(true)
    target.body.onWorldBounds = true
  }

  async move(distance, directionX, directionY) {
    distance = distance ?? 1
    player.play(`run_${direction}`)

    const targetX = player.x + directionX * distance * cell
    const targetY = player.y + directionY * distance * cell

    this.physics.moveTo(player, targetX, targetY, playerSpeed)

    await new Promise((resolve) => {
      const checkMovement = () => {
        const reachedTarget = Phaser.Math.Distance.Between(player.x, player.y, targetX, targetY) < 1.4
        if (reachedTarget || player.body.velocity.length() === 0) {
          player.body.velocity.set(0)
          player.play(`idle_${direction}`)
          this.physics.world.off("worldstep", checkMovement)
          resolve()
        }
      }

      this.physics.world.on("worldstep", checkMovement)
    })
  }

  handleCollision() {
    player.body.velocity.set(0)
    player.play(`idle_${direction}`)
  }
}

class BootScene extends Phaser.Scene {
  constructor() {
    super("boot")
  }

  preload() {
    this.load.image("tiles", "/tiles/map.png")
    this.load.spritesheet("loader", "/images/loader.png", { frameWidth: 340, frameHeight: 340 })
    if (!player) {
      this.load.spritesheet("target", "/images/target.png", { frameWidth: 40, frameHeight: 60 })
      this.load.image("grid", "/images/grid.png")
      this.load.spritesheet("player", "/images/player.png", { frameWidth: 16, frameHeight: 16 })
    }
  }

  create() {
    this.setupRunButton()
    this.anims.create({ key: "loader", frames: this.anims.generateFrameNumbers("loader"), frameRate: 50 })
    this.scene.start("LevelLoaderScene")
  }

  setupRunButton() {
    runButton.addEventListener("click", () => {
      if (running || gameOver) return

      setPositions()

      running = true
      gameOver = false
      runButton.classList.add("active")

      compiler.compile(editor.getValue()).then(() => {
        levelData[currentLevel].instructions.forEach(([text, color]) => { log(text, color) })
        setTimeout(() => {
          if (!gameOver) {
            running = false
            runButton.classList.remove("active")
          }
        }, 400)
      })
    })
  }
}


class LevelLoaderScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LevelLoaderScene' })
  }

  init(data) {
    this.levelNumber = data.levelNumber || 1
  }

  preload() {
    this.load.bitmapFont('myFont', '/fonts/myFont.png', '/fonts/myFont.fnt')
  }

  create() {
    const { centerX, centerY } = this.cameras.main
    this.cameras.main.setBackgroundColor('#000000')

    this.add.bitmapText(centerX, centerY, 'myFont', `Level ${this.levelNumber}`, 48).setOrigin(0.5, 1)

    const loadingBarWidth = 300
    const loadingBarHeight = 12
    const loadingBar = this.add.graphics().fillStyle(0xffffff, 1).fillRect(centerX - loadingBarWidth / 2, centerY + 50, 0, loadingBarHeight)

    this.tweens.add({
      targets: { width: 0 },
      width: loadingBarWidth,
      duration: 1500,
      ease: 'Linear',
      onUpdate: (tween) => loadingBar.clear().fillRect(centerX - loadingBarWidth / 2, centerY + 50, tween.progress * loadingBarWidth, loadingBarHeight),
      onComplete: () => this.scene.start(`level-${this.levelNumber}`)
    })

    this.cameras.main.fadeIn(500)
    this.time.delayedCall(1000, () => this.cameras.main.fadeOut(500))
  }


}



export const levels = [
  BootScene, LevelLoaderScene, ...levelData.map(createLevel),
]
