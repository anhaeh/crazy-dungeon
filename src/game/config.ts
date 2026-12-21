import * as Phaser from 'phaser'
import { BootScene } from './scenes/BootScene'
import { Dungeon3DScene } from './scenes/Dungeon3DScene'
import { DungeonScene } from './scenes/DungeonScene'
import { viewMode } from './view-mode'

export function createGame(parent: HTMLElement): Phaser.Game {
  const view = viewMode(location.search, Phaser.Device.Features.webGL)
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#000000',
    render: { pixelArt: true },
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    scene: [BootScene, view === '3d' ? Dungeon3DScene : DungeonScene],
  })
}
