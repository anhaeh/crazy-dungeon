import * as Phaser from 'phaser'
import { BootScene } from './scenes/BootScene'
import { Dungeon3DScene } from './scenes/Dungeon3DScene'
import { DungeonScene, type DungeonSceneData } from './scenes/DungeonScene'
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
  })
  // Phaser drops its canvas without releasing the context, so many runs in a row would pile them up.
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    if (game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) game.renderer.gl.getExtension('WEBGL_lose_context')?.loseContext()
  })
  return game
}

/** Starts the run's scene in the chosen view, replacing the one on screen if there is one. */
export function showDungeon(game: Phaser.Game, data: DungeonSceneData): void {
  if (game.scene.getScene('dungeon')) {
    game.scene.stop('dungeon') // `remove` alone skips SHUTDOWN, where the scene drops its bus subscriptions
    game.scene.remove('dungeon')
  }
  // The renderer decides, not the browser: Phaser can fall back to Canvas even where WebGL is available.
  const view = viewMode(chosenView(), isWebGL(game.renderer))
  game.scene.add('dungeon', view === '3d' ? Dungeon3DScene : DungeonScene, true, data)
}
