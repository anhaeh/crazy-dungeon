import * as Phaser from 'phaser'
import { BootScene } from './scenes/BootScene'
import { DungeonScene } from './scenes/DungeonScene'

export function createGame(parent: HTMLElement): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#000000',
    render: { pixelArt: true },
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    scene: [BootScene, DungeonScene],
  })
}
