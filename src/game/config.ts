import * as Phaser from 'phaser'
import { BootScene } from './scenes/BootScene'
import { Dungeon3DScene } from './scenes/Dungeon3DScene'
import { DungeonScene } from './scenes/DungeonScene'

/** SPIKE: `?3d` swaps in the World3D view. */
const use3d = new URLSearchParams(location.search).has('3d')

export function createGame(parent: HTMLElement): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#000000',
    render: { pixelArt: true },
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    scene: [BootScene, use3d ? Dungeon3DScene : DungeonScene],
  })
}
