import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import type { Dir } from '../core/types'
import { h, onTap } from './dom'

const DIRS: Dir[] = ['up', 'down', 'left', 'right']

/**
 * Old-UI D-pad (dungeonUI__controls.png) bottom-right: 4 wedge-shaped hit
 * zones (clip-path) around a center button that confirms. The center shows
 * the attack / talk icon according to the current selection.
 */
export function mountDpad(root: HTMLElement, ctrl: Controller, bus: Bus): HTMLElement {
  const center = h('button', { class: 'dpad__center', type: 'button', 'aria-label': 'Attack / talk' })
  onTap(center, () => ctrl.dispatch({ kind: 'confirm' }))
  const el = h('div', { class: 'dpad ui-control' },
    ...DIRS.map((dir) => {
      const b = h('button', { class: `dpad__dir dpad__dir--${dir}`, type: 'button', 'data-dir': dir, 'aria-label': `Move ${dir}` })
      onTap(b, () => ctrl.dispatch({ kind: 'move', dir }))
      return b
    }),
    center,
  )
  const refresh = () => {
    const sel = ctrl.getState().selection
    center.dataset.mode = sel?.kind === 'monster' ? 'attack' : sel?.kind === 'npc' ? 'talk' : 'none'
  }
  bus.on('selected', refresh)
  bus.on('stateChanged', refresh)
  refresh()
  root.append(el)
  return el
}
