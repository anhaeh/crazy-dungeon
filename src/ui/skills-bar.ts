import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import { canUseSkill } from '../core/rules/skills'
import { skills } from '../data'
import { h, onTap } from './dom'

const SLOTS = 6

/** 2×3 skill slots bottom-left: icon, `charges/points`, disabled when the skill can't be used now. */
export function mountSkillsBar(root: HTMLElement, ctrl: Controller, bus: Bus): HTMLElement {
  const slots = Array.from({ length: SLOTS }, (_, i) => {
    const slot = h('button', { class: 'skill-slot', type: 'button' })
    onTap(slot, () => {
      const s = ctrl.getState()
      const id = s.player.skills[i]?.id
      if (id && canUseSkill(s, id)) ctrl.dispatch({ kind: 'skill', id })
    })
    return slot
  })
  const el = h('div', { class: 'skills-bar ui-control' }, ...slots)

  const refresh = () => {
    const s = ctrl.getState()
    slots.forEach((slot, i) => {
      const k = s.player.skills[i]
      const def = k && skills[k.id]
      slot.replaceChildren()
      slot.classList.toggle('is-empty', !def)
      slot.classList.toggle('is-disabled', !!def && !canUseSkill(s, k.id))
      if (!def) { slot.removeAttribute('aria-label'); return }
      slot.setAttribute('aria-label', def.name)
      slot.append(
        h('img', { class: 'skill-slot__icon', src: `assets/skills/${def.image}`, alt: '', draggable: 'false' }),
        h('span', { class: 'skill-slot__charges' }, `${k.charges}/${def.points}`),
      )
    })
  }
  bus.on('stateChanged', refresh)
  refresh()
  root.append(el)
  return el
}
