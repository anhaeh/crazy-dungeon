import { items } from '../../data'
import { INVENTORY_MAX } from '../../core/rules/inventory'
import { h } from '../dom'
import { button, openLiveSheet, SECONDARY_BTN, type PanelDeps } from './sheet'

/** 10-slot bag; tapping an item shows its detail with Use (potions only) and Discard. */
export function openBag(deps: PanelDeps): void {
  let selected: number | null = null
  const act = (kind: 'useItem' | 'discardItem', index: number) => {
    selected = null
    deps.ctrl.dispatch({ kind, index })
  }

  openLiveSheet(deps, 'Bag', (refresh) => {
    const inv = deps.ctrl.getState().player.inventory
    if (selected !== null && selected >= inv.length) selected = null
    const slots = Array.from({ length: INVENTORY_MAX }, (_, i) => {
      const def = inv[i] ? items[inv[i]] : undefined
      const slot = h('button', {
        class: `bag__slot${i === selected ? ' is-selected' : ''}`, type: 'button', 'aria-label': def?.name ?? 'Empty slot',
      }, def && h('img', { src: `assets/items/${def.image}`, alt: '' }))
      if (def) slot.addEventListener('click', () => { selected = i === selected ? null : i; refresh() })
      return slot
    })

    const def = selected !== null ? items[inv[selected]] : undefined
    const index = selected
    const detail = def && index !== null && h('div', { class: 'bag__detail' },
      h('div', { class: 'item-head' },
        h('img', { class: 'item-head__icon', src: `assets/items/${def.image}`, alt: '' }),
        h('div', {}, h('div', { class: 'item-head__name' }, def.name), h('div', { class: 'item-head__legend' }, def.legend)),
      ),
      h('p', { class: 'item-desc' }, def.description),
      h('div', { class: 'sheet__actions' },
        def.type === 'potion' && button('Use', () => act('useItem', index)),
        button('Discard', () => act('discardItem', index), def.type === 'potion' ? SECONDARY_BTN : undefined),
      ),
    )
    return h('div', { class: 'bag' },
      h('div', { class: 'bag__count' }, `${inv.length}/${INVENTORY_MAX}`),
      h('div', { class: 'bag__grid' }, ...slots),
      detail,
    )
  })
}
