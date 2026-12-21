import { h } from '../dom'
import { openBag } from './bag'
import { confirm } from './confirm'
import { openMinimap } from './minimap'
import { openSave } from './save'
import { button, openSheet, type PanelDeps } from './sheet'
import { openStats } from './stats'

export interface MenuOptions { onRetreat(): void }

/** The ≡ menu. Save only while the run is on. */
export function openMenu(deps: PanelDeps, opts: MenuOptions): void {
  const retreat = async () => {
    if (await confirm(deps.root, 'Retreat and lose this run?')) opts.onRetreat()
  }
  const save = button('Save', () => openSave(deps))
  save.disabled = deps.ctrl.getState().phase !== 'playing'
  const content = h('div', { class: 'menu' },
    button('Bag', () => openBag(deps)),
    button('Stats', () => openStats(deps)),
    button('Map', () => openMinimap(deps)),
    save,
    button('Retreat', () => { void retreat() }),
  )
  openSheet(deps.root, 'Menu', content)
}
