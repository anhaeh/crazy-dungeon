import { otherView, switchLabel, type ViewOption } from '../../game/view-mode'
import type { QuestLog } from '../../bridge/quest-log'
import { h } from '../dom'
import { openBag } from './bag'
import { confirm } from './confirm'
import { openQuestLog } from './quest-log'
import { openSave } from './save'
import { button, closeSheet, openSheet, SECONDARY_BTN, type PanelDeps } from './sheet'
import { openStats } from './stats'

export interface MenuOptions {
  onRetreat(): void
  log: QuestLog
  /** Adds a button to switch how the dungeon is drawn, mid-run. */
  view?: ViewOption
}

/** The ≡ menu. Save only while the run is on. */
export function openMenu(deps: PanelDeps, opts: MenuOptions): void {
  const retreat = async () => {
    if (await confirm(deps.root, 'Retreat and lose this run?')) opts.onRetreat()
  }
  const s = deps.ctrl.getState()
  const save = button('Save', () => openSave(deps), SECONDARY_BTN)
  save.disabled = s.phase !== 'playing' || !s.entrySnapshot
  const { view } = opts
  const content = h('div', { class: 'menu' },
    h('p', { class: 'menu__score' }, `Score: ${deps.ctrl.getState().player.score}`),
    button('Bag', () => openBag(deps), SECONDARY_BTN),
    button('Stats', () => openStats(deps), SECONDARY_BTN),
    button('Quest log', () => openQuestLog(deps, opts.log), SECONDARY_BTN),
    save,
    view && button(switchLabel(view.current), () => { closeSheet(); view.onChange(otherView(view.current)) }, SECONDARY_BTN),
    button('Retreat', () => { void retreat() }),
  )
  openSheet(deps.root, 'Menu', content)
}
