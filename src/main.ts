import './ui/overlay.css'
import { createBus, type Bus } from './bridge/bus'
import { createController } from './bridge/controller'
import { createRng } from './core/rng'
import { SaveError, areaOf, decodeSave, type SaveData } from './core/save'
import { enterDungeon, loadGame, newGame } from './core/state'
import { stats } from './core/stats'
import type { GameEvent, GameState } from './core/types'
import { createGame } from './game/config'
import { ASSETS_READY } from './game/scenes/BootScene'
import { mountDpad } from './ui/dpad'
import { mountHud } from './ui/hud'
import { bindKeyboard } from './ui/keyboard'
import { openMenu } from './ui/panels/menu'
import { mountMerchant } from './ui/panels/merchant'
import { mountNpcDialogs } from './ui/panels/npc-dialog'
import { closeSheet } from './ui/panels/sheet'
import { mountRotateNotice } from './ui/rotate-notice'
import { showClassSelect } from './ui/screens/class-select'
import { showEndScreen } from './ui/screens/end-screen'
import { showLoadScreen } from './ui/screens/load'
import { showMainMenu } from './ui/screens/main-menu'
import { mountSkillsBar } from './ui/skills-bar'
import { mountTargetCard } from './ui/target-card'
import { createToasts } from './ui/toasts'

/** Time for the death / last-hit feedback to play before the end screen replaces the run. */
const END_SCREEN_DELAY_MS = 1200

const gameRoot = document.getElementById('game')!
const ui = document.getElementById('ui')!
ui.addEventListener('contextmenu', (e) => e.preventDefault())

interface Run { state: GameState; bus: Bus; stop(): void }
let run: Run | null = null

// Router: menu → classSelect | load → game → end → menu.
function showMenu(error?: string): void {
  stopRun()
  showMainMenu(ui, { onNew: showClasses, onLoad: showLoad, error })
}

function showLoad(): void {
  showLoadScreen(ui, { onLoad: startRun, onBack: () => showMenu() })
}

function showClasses(): void {
  showClassSelect(ui, { onStart: startRun, onBack: () => showMenu() })
}

function stopRun(): void {
  run?.stop()
  run = null
}

/** Bus view whose subscriptions are all dropped by `dispose()`. */
function scopedBus(bus: Bus): Bus & { dispose(): void } {
  const offs: (() => void)[] = []
  return {
    on: ((type, fn) => {
      const off = bus.on(type, fn)
      offs.push(off)
      return off
    }) as Bus['on'],
    emit: (e) => bus.emit(e),
    dispose: () => { for (const off of offs.splice(0)) off() },
  }
}

/** Starts a new run for a class, or resumes a save at the start of its dungeon. */
function startRun(from: string | SaveData): void {
  stopRun()
  ui.replaceChildren()
  const rng = createRng(Date.now())
  const state = typeof from === 'string' ? newGame(from, rng) : loadGame(from)
  const bus = scopedBus(createBus())
  const controller = createController(state, bus, rng)
  const abort = new AbortController()

  const game = createGame(gameRoot)
  game.events.once(ASSETS_READY, () => game.scene.start('dungeon', { controller, bus }))

  const panels = { root: ui, ctrl: controller, bus }
  mountHud(ui, controller, bus, { onMenu: () => openMenu(panels, { onRetreat: () => showMenu() }) })
  mountTargetCard(ui, controller, bus)
  const toasts = createToasts(ui)
  bus.on('toast', (e) => toasts.push(e.text))
  mountSkillsBar(ui, controller, bus)
  mountDpad(ui, controller, bus)
  mountNpcDialogs(panels)
  mountMerchant(panels)
  mountRotateNotice(ui, abort.signal)
  const unbindKeys = bindKeyboard(controller)

  let endTimer: ReturnType<typeof setTimeout> | undefined
  const finish = (won: boolean) => {
    if (endTimer !== undefined) return
    endTimer = setTimeout(() => {
      const { level, gold, score } = state.player
      const dungeon = state.dungeon.number
      stopRun()
      showEndScreen(ui, { won, dungeon, level, gold, score, onMenu: () => showMenu() })
    }, END_SCREEN_DELAY_MS)
  }
  bus.on('gameOver', () => finish(false))
  bus.on('victory', () => finish(true))

  run = {
    state,
    bus,
    stop() {
      clearTimeout(endTimer)
      unbindKeys()
      bus.dispose()
      abort.abort()
      closeSheet()
      game.destroy(true)
      ui.replaceChildren()
      delete document.body.dataset.panel
    },
  }
}

/** A QR / shared link opens the game with `#save=<code>`: load it, then drop the hash. */
async function boot(): Promise<void> {
  const hash = location.hash
  if (!hash.startsWith('#save=')) return showMenu()
  history.replaceState(null, '', location.pathname + location.search)
  let data: SaveData
  try {
    data = await decodeSave(decodeURIComponent(hash.slice('#save='.length)))
  } catch (e) {
    // decodeURIComponent throws URIError on a mangled link: that is a bad code too.
    if (!(e instanceof SaveError) && !(e instanceof URIError)) throw e
    return showMenu(e instanceof SaveError ? e.message : 'Invalid save code')
  }
  startRun(data) // outside the try: a failure starting the run is a bug, not a bad code
}
void boot()

// Dev-only hooks for manual/Playwright checks; `import.meta.env.DEV` strips them from builds.
if (import.meta.env.DEV) {
  const emitAll = (r: Run, events: GameEvent[]) => {
    for (const e of events) r.bus.emit(e)
    r.bus.emit({ type: 'stateChanged' })
  }
  Object.assign(window, {
    __debug: {
      /** Deals the rest of the hero's health and ends the run through the normal gameOver flow. */
      kill() {
        if (!run || run.state.phase !== 'playing') return
        const p = run.state.player
        const amount = stats(p).maxHealth - p.damage
        p.damage += amount
        run.state.phase = 'dead'
        emitAll(run, [{ type: 'playerDamaged', amount }, { type: 'gameOver' }])
      },
      /** The live run state (read it or tweak it before `goto`). */
      state: () => run?.state,
      /** Jumps to dungeon `n` with a fresh seed, fixing the area first so a save made there stays valid. */
      goto(n: number) {
        if (run?.state.phase !== 'playing') return
        run.state.player.area = areaOf(n)
        emitAll(run, enterDungeon(run.state, n, Date.now()))
      },
      /** Ends the run as if boss_7 had just died. */
      win() {
        if (!run || run.state.phase !== 'playing') return
        run.state.phase = 'won'
        emitAll(run, [{ type: 'victory' }])
      },
    },
  })
}
