import type { NpcDialog, NpcType } from '../../core/types'
import { h } from '../dom'
import { openSheet, type PanelDeps } from './sheet'

export const portraitSrc = (type: NpcType) => `assets/npcs/portraits/${type}.png`

export const npcTitle = (type: string) => type[0].toUpperCase() + type.slice(1)

/** `text` as nodes, with the first appearance of each highlight wrapped; the ones it lacks are ignored. */
function highlighted(text: string, highlights: string[] = []): (string | HTMLElement)[] {
  const spans = highlights
    .map((hl) => ({ at: hl ? text.indexOf(hl) : -1, hl }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
  const out: (string | HTMLElement)[] = []
  let pos = 0
  for (const { at, hl } of spans) {
    if (at < pos) continue // overlaps the previous one
    out.push(text.slice(pos, at), h('strong', { class: 'dialog__hl' }, hl))
    pos = at + hl.length
  }
  return [...out, text.slice(pos)]
}

/**
 * Opens the bottom dialog on `npcDialog`. Each enabled option dispatches its
 * action and closes; ✕ / tap outside dispatch `close` (the necromancer and the zombie leave).
 */
export function mountNpcDialogs(deps: PanelDeps): void {
  deps.bus.on('npcDialog', ({ dialog }) => open(deps, dialog))
}

function open(deps: PanelDeps, d: NpcDialog): void {
  const npc = deps.ctrl.getState().dungeon.npcs.find((n) => n.id === d.npcId)
  let action: NpcDialog['options'][number]['action'] = 'close'
  // The main option (red) is the last one that does something; the others are dark stone.
  const main = d.options.filter((o) => o.action !== 'close').at(-1) ?? d.options[0]
  const options = d.options.map((o) => {
    const b = h('button', { class: `dialog__option${o === main ? '' : ' is-secondary'}`, type: 'button', disabled: !!o.disabled }, o.label)
    b.addEventListener('click', () => {
      if (o.disabled) return
      action = o.action
      sheet.close()
    })
    return b
  })
  const content = h('div', { class: 'dialog' },
    h('p', { class: 'dialog__text' }, ...highlighted(d.text, d.highlights)),
    h('div', { class: 'dialog__options' }, ...options),
  )
  // Dispatch after the sheet is gone so a sheet opened by the action isn't closed by us.
  const sheet = openSheet(deps.root, npc ? npcTitle(npc.type) : (d.title ?? ''), content, {
    portrait: npc && portraitSrc(npc.type),
    onClose: () => deps.ctrl.dispatch({ kind: 'npc', npcId: d.npcId, action }),
  })
}
