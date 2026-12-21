import * as Phaser from 'phaser'
import { BootScene } from './scenes/BootScene'
import { Dungeon3DScene } from './scenes/Dungeon3DScene'
import { DungeonScene } from './scenes/DungeonScene'
import { viewMode } from './view-mode'

/** Asks the browser directly: Phaser's own check isn't in its type definitions. */
function hasWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl')
  gl?.getExtension('WEBGL_lose_context')?.loseContext() // browsers allow only a few live contexts
  return gl !== null
}

export function createGame(parent: HTMLElement): Phaser.Game {
  const view = viewMode(location.search, hasWebGL())
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#000000',
    render: { pixelArt: true },
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    scene: [BootScene, view === '3d' ? Dungeon3DScene : DungeonScene],
  })
}
