import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import type { Dir } from '../core/types'
import { h, onTap } from './dom'

const DIRS: Dir[] = ['up', 'down', 'left', 'right']

/**
 * Round D-pad bottom-right, drawn by the gothic kit's dpad.png: 4 wedge-shaped
 * hit zones (clip-path) covering the plate, each followed by a glow span over
 * its petal (a sibling, so the wedge clip doesn't cut it) that lights up while
 * pressed, around a center button that confirms. The center shows the attack /
 * talk / interact icon according to the current selection.
 */
export function mountDpad(root: HTMLElement, ctrl: Controller, bus: Bus): HTMLElement {
  const center = h('button', { class: 'dpad__center', type: 'button', 'aria-label': 'Attack / talk / interact' })
  onTap(center, () => ctrl.dispatch({ kind: 'confirm' }))
  const el = h('div', { class: 'dpad ui-control' },
    ...DIRS.flatMap((dir) => {
      const b = h('button', { class: `dpad__dir dpad__dir--${dir}`, type: 'button', 'data-dir': dir, 'aria-label': `Move ${dir}` })
      onTap(b, () => ctrl.dispatch({ kind: 'move', dir }))
      return [b, h('span', { class: `dpad__petal dpad__petal--${dir}`, 'aria-hidden': 'true' })]
    }),
    center,
  )
  const refresh = () => {
    const sel = ctrl.getState().selection
    center.dataset.mode = sel?.kind === 'monster' ? 'attack' : sel?.kind === 'npc' ? 'talk' : sel?.kind === 'prop' ? 'interact' : 'none'
  }
  bus.on('selected', refresh)
  bus.on('stateChanged', refresh)
  refresh()
  root.append(el)
  return el
}
