import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import { monsterAttack, monsterGold, monsterMaxHealth } from '../core/rules/combat'
import { searchable } from '../core/rules/props'
import { monsters, props } from '../data'
import { h, onTap } from './dom'

/** Card under the top bar. Monster: the hero's panel with the portrait instead of the heart and rows for name, HP and attack | gold | level. NPC: portrait and name. Prop: also a button to search it. */
export function mountTargetCard(root: HTMLElement, ctrl: Controller, bus: Bus): HTMLElement {
  const img = h('img', { class: 'target-card__portrait', alt: '' }) as HTMLImageElement
  const name = h('div', { class: 'target-card__name' })
  const level = h('span', { class: 'target-card__level' })
  const fill = h('div', { class: 'hpbar__fill' })
  const hpText = h('span', { class: 'hpbar__text' })
  const bar = h('div', { class: 'hpbar hpbar--hud' }, h('div', { class: 'hpbar__track' }, fill), hpText)
  const attack = h('span', { class: 'target-card__attack' })
  const gold = h('span', { class: 'target-card__gold' })
  const statsRow = h('div', { class: 'topbar__row target-card__stats' },
    h('span', {}, h('img', { class: 'target-card__icon', src: 'assets/ui/hud/ability-swords.png', alt: 'Attack' }), attack),
    h('span', {}, h('img', { class: 'target-card__icon', src: 'assets/ui/hud/gold-coins.png', alt: 'Gold' }), gold),
    level,
  )
  const panel = h('div', { class: 'topbar__info target-card__panel' }, bar, statsRow)
  const interact = h('button', { class: 'target-card__interact ui-control', type: 'button' }, 'Interact')
  onTap(interact, () => ctrl.dispatch({ kind: 'confirm' }))
  const el = h('div', { class: 'target-card', hidden: true },
    h('div', { class: 'target-card__frame' }, img),
    name,
    panel,
    interact,
  )

  const refresh = () => {
    const s = ctrl.getState()
    const sel = s.selection
    const m = sel?.kind === 'monster' ? s.dungeon.monsters.find((x) => x.id === sel.id && x.alive) : undefined
    const n = sel?.kind === 'npc' ? s.dungeon.npcs.find((x) => x.id === sel.id) : undefined
    const prop = sel?.kind === 'prop' && searchable(s, sel.id) ? props[s.dungeon.theme].find((x) => x.id === s.dungeon.props[sel.id]) : undefined
    el.hidden = !m && !n && !prop
    el.classList.toggle('target-card--npc', !!n)
    el.classList.toggle('target-card--prop', !!prop)
    interact.hidden = !prop
    if (m) {
      const def = monsters[m.kind]
      const max = monsterMaxHealth(m)
      const hp = Math.max(0, max - m.damage)
      img.src = `assets/monsters/portraits/${def.image}.png`
      name.textContent = def.name
      level.textContent = `Lv ${m.level}`
      fill.style.width = `${Math.round((hp / max) * 100)}%`
      hpText.textContent = `${hp}/${max}`
      attack.textContent = String(monsterAttack(m))
      gold.textContent = String(monsterGold(m, s.player))
      panel.hidden = false
    }
    else if (n) {
      img.src = `assets/npcs/portraits/${n.type}.png`
      name.textContent = n.type[0].toUpperCase() + n.type.slice(1)
      panel.hidden = true
    }
    else if (prop) {
      img.src = `assets/terrains/${s.dungeon.theme}/portraits/${prop.id}.png`
      name.textContent = prop.name
      panel.hidden = true
    }
  }
  bus.on('selected', refresh)
  bus.on('stateChanged', refresh)
  refresh()
  root.append(el)
  return el
}
