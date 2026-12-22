import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import { canUseSkill } from '../core/rules/skills'
import type { GameState } from '../core/types'
import { skills } from '../data'
import { h, onTap } from './dom'

const SLOTS = 6

/** Gothic HUD kit art for the skills the layout wireframe shows; every other skill keeps its own icon. */
const KIT_ART: Record<string, { icon: string; glow?: boolean }> = {
  fury_attack: { icon: 'assets/ui/hud/ability-swords.png' },
  heal: { icon: 'assets/ui/hud/ability-magic.png', glow: true },
}

/** Icon for a skill slot: the kit art when there is one (`kit`), else the skill's own image; `glow` asks for the green frame. */
export function skillArt(id: string): { src: string; kit: boolean; glow: boolean } {
  const art = KIT_ART[id]
  return art ? { src: art.icon, kit: true, glow: !!art.glow } : { src: `assets/skills/${skills[id]?.image}`, kit: false, glow: false }
}

/** One skill button, shared by the portrait grid and the desktop hotbar. `keep` nodes (a keycap) stay put. */
export interface SkillSlotView {
  el: HTMLElement
  icon: HTMLImageElement
  charges: HTMLElement
  id: string
}

/** Paints charges, the icon and empty / disabled from the same rules as a tap. */
export function syncSkillSlot(slot: SkillSlotView, s: GameState, index: number): void {
  const k = s.player.skills[index]
  const def = k && skills[k.id]
  slot.el.classList.toggle('is-empty', !def)
  slot.el.classList.toggle('is-disabled', !!def && !canUseSkill(s, k.id))
  if (!def) {
    if (slot.id) {
      slot.icon.remove()
      slot.charges.remove()
      slot.el.removeAttribute('aria-label')
      slot.el.classList.remove('skill-slot--glow')
      slot.id = ''
    }
    return
  }
  if (slot.id !== k.id) {
    slot.id = k.id
    const art = skillArt(k.id)
    slot.icon.src = art.src
    slot.icon.classList.toggle('skill-slot__icon--kit', art.kit)
    slot.el.classList.toggle('skill-slot--glow', art.glow)
    slot.el.setAttribute('aria-label', def.name)
    slot.el.append(slot.icon, slot.charges)
  }
  slot.charges.textContent = `${k.charges}/${def.points}`
}

/** 2×3 skill slots bottom-left: icon, `charges/points`, disabled when the skill can't be used now. */
export function mountSkillsBar(root: HTMLElement, ctrl: Controller, bus: Bus): HTMLElement {
  const slots = Array.from({ length: SLOTS }, (_, i) => {
    const el = h('button', { class: 'skill-slot', type: 'button' })
    const icon = h('img', { class: 'skill-slot__icon', alt: '', draggable: 'false' }) as HTMLImageElement
    const charges = h('span', { class: 'skill-slot__charges' })
    onTap(el, () => {
      const s = ctrl.getState()
      const id = s.player.skills[i]?.id
      if (id && canUseSkill(s, id)) ctrl.dispatch({ kind: 'skill', id })
    })
    return { el, icon, charges, id: '' }
  })
  const bar = h('div', { class: 'skills-bar ui-control' }, ...slots.map((x) => x.el))

  const refresh = () => {
    const s = ctrl.getState()
    slots.forEach((slot, i) => syncSkillSlot(slot, s, i))
  }
  bus.on('stateChanged', refresh)
  refresh()
  root.append(bar)
  return bar
}
