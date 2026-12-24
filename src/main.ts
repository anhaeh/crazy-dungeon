import './ui/overlay.css'
import { createBus, type Bus } from './bridge/bus'
import { createController } from './bridge/controller'
import { createQuestLog } from './bridge/quest-log'
import { createRng } from './core/rng'
import { SaveError, areaOf, decodeSave, type SaveData } from './core/save'
import { enterDungeon, loadGame, newGame } from './core/state'
import { stats } from './core/stats'
import type { CampaignMap, GameEvent, GameMode, GameState } from './core/types'
import { createGame, showDungeon } from './game/config'
import { chooseView, chosenView, hasWebGL, type ViewOption } from './game/view-mode'
import { ASSETS_READY } from './game/scenes/BootScene'
import { mountDeathFade } from './ui/death-fade'
import { mountDesktopHud } from './ui/desktop-hud'
import { mountDpad } from './ui/dpad'
import { mountHud } from './ui/hud'
import { bindKeyboard } from './ui/keyboard'
import { mountMinimapHud } from './ui/minimap-hud'
import { openBag } from './ui/panels/bag'
import { openMenu } from './ui/panels/menu'
import { mountMerchant } from './ui/panels/merchant'
import { openMinimap } from './ui/panels/minimap'
import { mountNpcDialogs } from './ui/panels/npc-dialog'
import { closeSheet, onSheetOpen } from './ui/panels/sheet'
import { openQuestLog } from './ui/panels/quest-log'
import { mountRotateNotice } from './ui/rotate-notice'
import { showBestiary } from './ui/screens/bestiary'
import { showClassSelect } from './ui/screens/class-select'
import { runSummary } from './ui/share'
import { showEndScreen } from './ui/screens/end-screen'
import { showLoadScreen } from './ui/screens/load'
import { showMainMenu } from './ui/screens/main-menu'
import { showMapSelect } from './ui/screens/map-select'
import { mountSkillsBar } from './ui/skills-bar'
import { mountTargetCard } from './ui/target-card'
import { createToasts } from './ui/toasts'

/** Time for the death / last-hit feedback to play before the end screen replaces the run. */
const END_SCREEN_DELAY_MS = 1200

const gameRoot = document.getElementById('game')!
const ui = document.getElementById('ui')!
ui.addEventListener('contextmenu', (e) => e.preventDefault())
// Mounted once, outside #ui (which every screen replaces): landscape shows it on every screen.
mountRotateNotice(document.body)

/** While a run is active, closing/leaving the page (Android back, edge swipe) asks first. */
const confirmLeave = (e: BeforeUnloadEvent) => {
  e.preventDefault()
  e.returnValue = '' // older Chrome/Safari need it set to show the prompt
}

const canSwitchView = hasWebGL()
/** The 2D/3D switch for the in-game menu; `onSwitched` runs once the choice is saved. */
function viewOption(onSwitched: () => void): ViewOption | undefined {
  if (!canSwitchView) return undefined
  return { current: chosenView(), onChange: (view) => { chooseView(view); onSwitched() } }
}

interface Run { state: GameState; bus: Bus; stop(): void }
let run: Run | null = null

// Router: menu → classSelect | load → game → end → menu.
function showMenu(error?: string): void {
  stopRun()
  showMainMenu(ui, {
    onNew: () => showClasses('classic'),
    onAdventure: () => showClasses('adventure'),
    onCampaign: () => showClasses('campaign'),
    onBestiary: showBestiaryScreen,
    onLoad: showLoad,
    error,
  })
}

function showBestiaryScreen(): void {
  showBestiary(ui, { onBack: () => showMenu() })
}

function showLoad(): void {
  showLoadScreen(ui, { onLoad: startRun, onBack: () => showMenu() })
}

function showClasses(mode: GameMode): void {
  showClassSelect(ui, {
    onStart: (classId) => (mode === 'campaign' ? showMaps(classId) : startRun(classId, mode)),
    onBack: () => showMenu(),
  })
}

function showMaps(classId: string): void {
  showMapSelect(ui, {
    hero: classId,
    onPick: (map) => startRun(classId, 'campaign', map),
    onBack: () => showClasses('campaign'),
  })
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
function startRun(from: string | SaveData, mode: GameMode = 'classic', map?: CampaignMap): void {
  stopRun()
  ui.replaceChildren()
  const rng = createRng(Date.now())
  const state = typeof from === 'string' ? newGame(from, rng, mode, map) : loadGame(from)
  const bus = scopedBus(createBus())
  const controller = createController(state, bus, rng)
  const log = createQuestLog(state, bus)
  const abort = new AbortController()

  const game = createGame(gameRoot)
  let assetsReady = false
  const showScene = () => { if (assetsReady) showDungeon(game, { controller, bus }) }
  game.events.once(ASSETS_READY, () => { assetsReady = true; showScene() })

  const panels = { root: ui, ctrl: controller, bus }
  const onMenu = () => openMenu(panels, { onRetreat: () => showMenu(), log, view: viewOption(showScene) })
  // Before the HUD, so its ≡ button is drawn (and tapped) over the map's corner.
  mountMinimapHud(ui, controller, bus, () => openMinimap(panels), abort.signal)
  mountHud(ui, controller, bus, { onMenu })
  mountTargetCard(ui, controller, bus)
  const toasts = createToasts(ui, () => openQuestLog(panels, log), () => openBag(panels))
  bus.on('toast', (e) => toasts.push(e.text))
  mountSkillsBar(ui, controller, bus)
  mountDpad(ui, controller, bus)
  mountDesktopHud(ui, controller, bus, {
    onMenu,
    onBag: () => openBag(panels),
    onMap: () => openMinimap(panels),
  }, abort.signal)
  mountNpcDialogs(panels)
  mountMerchant(panels)
  const offSheetOpen = onSheetOpen(() => controller.clearPending()) // no queued move runs under a panel
  const unbindKeys = bindKeyboard(controller)

  let endTimer: ReturnType<typeof setTimeout> | undefined
  const finish = (won: boolean) => {
    if (endTimer !== undefined) return
    if (!won) mountDeathFade(ui, END_SCREEN_DELAY_MS)
    endTimer = setTimeout(() => {
      const { level, gold, score } = state.player
      const dungeon = state.dungeon.number
      const shareText = runSummary({ won, dungeon, player: state.player })
      stopRun()
      showEndScreen(ui, { won, dungeon, level, gold, score, shareText, onMenu: () => showMenu() })
    }, END_SCREEN_DELAY_MS)
  }
  bus.on('gameOver', () => finish(false))
  bus.on('victory', () => finish(true))
  window.addEventListener('beforeunload', confirmLeave, { signal: abort.signal })

  run = {
    state,
    bus,
    stop() {
      clearTimeout(endTimer)
      unbindKeys()
      offSheetOpen()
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
    if (e instanceof SaveError) return showMenu(e.message)
    if (e instanceof URIError) return showMenu('Invalid save code')
    console.error(e) // a bug or a missing browser API: still land on a usable menu, not a black page
    return showMenu('Could not load this save')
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
