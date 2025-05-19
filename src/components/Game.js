import Phaser from "phaser"
import { levels } from "./Levels.js"
import gameConfig from "./Config.js"

const { size, canvas, backgroundColor, debug } = gameConfig

export const game = new Phaser.Game({
    type: Phaser.WEBGL,
    width: size,
    height: size,
    canvas: canvas,
    backgroundColor: backgroundColor,
    physics: {
        default: 'arcade',
        arcade: { debug },
    },

    pixelArt: true,
    scene: levels,
    scale: {
        mode: Phaser.Scale.NO_CENTER,
    }
})

export const initializeGame = () => {
    game.scene.start("boot")
}
