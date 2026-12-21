import './ui/overlay.css'
import { createBus } from './bridge/bus'
import { createController } from './bridge/controller'
import { createRng } from './core/rng'
import { newGame } from './core/state'
import { createGame } from './game/config'
import { ASSETS_READY } from './game/scenes/BootScene'
import { mountDpad } from './ui/dpad'
import { mountHud } from './ui/hud'
import { bindKeyboard } from './ui/keyboard'
import { openMenu } from './ui/panels/menu'
import { mountMerchant } from './ui/panels/merchant'
import { mountNpcDialogs } from './ui/panels/npc-dialog'
import { mountRotateNotice } from './ui/rotate-notice'
import { mountSkillsBar } from './ui/skills-bar'
import { mountTargetCard } from './ui/target-card'
import { createToasts } from './ui/toasts'

// Temporary boot straight into a paladin run (Task 13 adds the menus).
const rng = createRng(Date.now())
const state = newGame('paladin', rng)
const bus = createBus()
const controller = createController(state, bus, rng)

const game = createGame(document.getElementById('game')!)
game.events.once(ASSETS_READY, () => game.scene.start('dungeon', { controller, bus }))

const ui = document.getElementById('ui')!
ui.addEventListener('contextmenu', (e) => e.preventDefault())
const panels = { root: ui, ctrl: controller, bus }
// Task 14 sends Retreat back to the main menu; until then a reload starts a new run.
mountHud(ui, controller, bus, { onMenu: () => openMenu(panels, { onRetreat: () => location.reload() }) })
mountTargetCard(ui, controller, bus)
const toasts = createToasts(ui)
bus.on('toast', (e) => toasts.push(e.text))
mountSkillsBar(ui, controller, bus)
mountDpad(ui, controller, bus)
mountNpcDialogs(panels)
mountMerchant(panels)
mountRotateNotice(ui)
bindKeyboard(controller)

// Dev-only handle for manual/Playwright checks (stripped from production builds).
if (import.meta.env.DEV) Object.assign(window, { __game: { state, controller, bus } })
