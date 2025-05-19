const gameConfig = {
    size: 320,
    grid: 20,
    cell: 16,
    cellCenter: 8,
    playerSize: 16,
    playerSpeed: 50,
    delayTime: 100,
    canvas: document.getElementById('game-canvas'),
    backgroundColor: '#000000',
    debug: false,
}

gameConfig.cell = gameConfig.size / gameConfig.grid
gameConfig.cellCenter = gameConfig.cell / 2


export default gameConfig