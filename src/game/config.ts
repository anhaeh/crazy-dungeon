import * as Phaser from 'phaser'
import { BootScene } from './scenes/BootScene'
import { Dungeon3DScene } from './scenes/Dungeon3DScene'
import { DungeonScene } from './scenes/DungeonScene'
import { viewMode } from './view-mode'

type Gl = WebGLRenderingContext | null

/** Browsers keep only a few contexts alive, and free them late unless told to. */
const release = (gl: Gl) => gl?.getExtension('WEBGL_lose_context')?.loseContext()

/** Asks the browser directly: Phaser's own check isn't in its type definitions. */
function hasWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl')
  release(gl)
  return gl !== null
}

export function createGame(parent: HTMLElement): Phaser.Game {
  const view = viewMode(location.search, hasWebGL())
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#000000',
    render: { pixelArt: true },
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    scene: [BootScene, view === '3d' ? Dungeon3DScene : DungeonScene],
  })
  // Phaser drops its canvas without releasing the context, so many runs in a row would pile them up.
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    if (game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) release(game.renderer.gl)
  })
  return game
}
