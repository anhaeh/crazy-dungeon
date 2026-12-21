import type { NpcDialog } from '../../core/types'
import { h } from '../dom'
import { openSheet, type PanelDeps } from './sheet'

const title = (type: string) => type[0].toUpperCase() + type.slice(1)

/**
 * Opens the bottom dialog on `npcDialog`. Each enabled option dispatches its
 * action and closes; ✕ / tap outside dispatch `close` (the necromancer leaves).
 */
export function mountNpcDialogs(deps: PanelDeps): void {
  deps.bus.on('npcDialog', ({ dialog }) => open(deps, dialog))
}

function open(deps: PanelDeps, d: NpcDialog): void {
  const npc = deps.ctrl.getState().dungeon.npcs.find((n) => n.id === d.npcId)
  let action: NpcDialog['options'][number]['action'] = 'close'
  const options = d.options.map((o) => {
    const b = h('button', { class: 'dialog__option', type: 'button', disabled: !!o.disabled }, o.label)
    b.addEventListener('click', () => {
      if (o.disabled) return
      action = o.action
      sheet.close()
    })
    return b
  })
  const content = h('div', { class: 'dialog' },
    h('div', { class: 'dialog__message' },
      npc && h('img', { class: 'dialog__portrait', src: `assets/npcs/portraits/${npc.type}.png`, alt: '' }),
      h('p', { class: 'dialog__text' }, d.text),
    ),
    h('div', { class: 'dialog__options' }, ...options),
  )
  // Dispatch after the sheet is gone so a sheet opened by the action isn't closed by us.
  const sheet = openSheet(deps.root, npc ? title(npc.type) : '', content, {
    className: 'sheet--dialog',
    onClose: () => deps.ctrl.dispatch({ kind: 'npc', npcId: d.npcId, action }),
  })
}
