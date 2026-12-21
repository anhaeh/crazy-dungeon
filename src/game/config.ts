import * as Phaser from 'phaser'
import { BootScene } from './scenes/BootScene'
import { Dungeon3DScene } from './scenes/Dungeon3DScene'
import { DungeonScene } from './scenes/DungeonScene'
import { chosenView, viewMode } from './view-mode'

const isWebGL = (r: Phaser.Game['renderer']) => r instanceof Phaser.Renderer.WebGL.WebGLRenderer

export function createGame(parent: HTMLElement): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#000000',
    render: { pixelArt: true },
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    scene: BootScene,
    callbacks: {
      // Picked once the renderer exists: Phaser can fall back to Canvas even where WebGL is available.
      postBoot: (g) => {
        g.scene.add('dungeon', viewMode(chosenView(), isWebGL(g.renderer)) === '3d' ? Dungeon3DScene : DungeonScene)
      },
    },
  })
  // Phaser drops its canvas without releasing the context, so many runs in a row would pile them up.
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    if (game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) game.renderer.gl.getExtension('WEBGL_lose_context')?.loseContext()
  })
  return game
}
