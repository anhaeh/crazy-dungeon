import { createBus } from './bridge/bus'
import { createController } from './bridge/controller'
import type { Action } from './bridge/controller'
import { createRng } from './core/rng'
import { newGame } from './core/state'
import { createGame } from './game/config'
import { ASSETS_READY } from './game/scenes/BootScene'

// Temporary boot (Task 12/13 replace this with menus and keyboard.ts).
const style = document.createElement('style')
style.textContent = `
  html, body, #game { width: 100%; height: 100%; margin: 0; padding: 0; background: #000; overflow: hidden; }
  #game canvas { image-rendering: pixelated; display: block; }
`
document.head.append(style)

const rng = createRng(Date.now())
const state = newGame('paladin', rng)
const bus = createBus()
const controller = createController(state, bus, rng)

const game = createGame(document.getElementById('game')!)
game.events.once(ASSETS_READY, () => game.scene.start('dungeon', { controller, bus }))

const keys: Record<string, Action> = {
  ArrowUp: { kind: 'move', dir: 'up' }, KeyW: { kind: 'move', dir: 'up' },
  ArrowDown: { kind: 'move', dir: 'down' }, KeyS: { kind: 'move', dir: 'down' },
  ArrowLeft: { kind: 'move', dir: 'left' }, KeyA: { kind: 'move', dir: 'left' },
  ArrowRight: { kind: 'move', dir: 'right' }, KeyD: { kind: 'move', dir: 'right' },
  Space: { kind: 'confirm' },
}
window.addEventListener('keydown', (e) => {
  const a = keys[e.code]
  if (!a) return
  e.preventDefault()
  controller.dispatch(a)
})
