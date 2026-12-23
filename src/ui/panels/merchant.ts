import { items, skills } from '../../data'
import { h } from '../dom'
import { npcTitle, portraitSrc } from './npc-dialog'
import { button, closeSheet, openLiveSheet, type PanelDeps } from './sheet'

const line = (icon: string, name: string, legend: string, desc: string, price: number, gold: number, actionLabel: string, buy: () => void) =>
  h('div', { class: 'merchant__row' },
    h('div', { class: 'item-head' },
      h('img', { class: 'item-head__icon', src: icon, alt: '' }),
      h('div', { class: 'item-head__text' },
        h('div', { class: 'item-head__name' }, name),
        h('div', { class: 'item-head__legend' }, legend),
        h('div', { class: 'item-desc' }, desc),
      ),
    ),
    h('div', { class: `merchant__price${gold < price ? ' is-short' : ''}` },
      h('img', { class: 'gold-icon', src: 'assets/ui/gold__icon.png', alt: '' }), String(price)),
    button(actionLabel, buy),
  )

/** Opens the shop/trainer sheet on `shopOpened`; stock and gold follow the state while open. */
export function mountMerchant(deps: PanelDeps): void {
  deps.bus.on('shopOpened', ({ npcId }) => {
    const initial = deps.ctrl.getState().dungeon.npcs.find((n) => n.id === npcId)
    const type = initial?.type ?? 'merchant'
    const isTeacher = type === 'trainer' || type === 'mage'
    openLiveSheet(deps, npcTitle(type), () => {
      const s = deps.ctrl.getState()
      const npc = s.dungeon.npcs.find((n) => n.id === npcId)
      if (!npc) { queueMicrotask(closeSheet); return h('div') }
      const gold = s.player.gold
      const buy = (kind: 'buyItem' | 'buySkill', id: string) => () => deps.ctrl.dispatch({ kind, npcId, id })
      const rows = [
        ...(npc.items ?? []).map((id) => {
          const d = items[id]
          return line(`assets/items/${d.image}`, d.name, d.legend, d.description, d.price, gold, 'Buy', buy('buyItem', id))
        }),
        ...(npc.skills ?? []).map((id) => {
          const d = skills[id]
          return line(`assets/skills/${d.image}`, d.name, `Skill · ${d.points} charges`, d.description, d.price, gold, isTeacher ? 'Learn' : 'Buy', buy('buySkill', id))
        }),
      ]
      return h('div', { class: 'merchant' },
        h('div', { class: 'merchant__gold' }, h('img', { class: 'gold-icon', src: 'assets/ui/gold__icon.png', alt: '' }), `Your gold: ${gold}`),
        ...(rows.length ? rows : [h('p', { class: 'item-desc' }, isTeacher ? 'Nothing left to teach' : 'Sold out')]),
      )
    }, { portrait: portraitSrc(type) })
  })
}
