import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import { MONSTER_EXP, monsterAttack, monsterGold, monsterMaxHealth } from '../core/rules/combat'
import { monsters } from '../data'
import { h } from './dom'

/** Compact card under the top bar for the selected monster (level, HP and a framed attack | gold | exp row) or NPC. */
export function mountTargetCard(root: HTMLElement, ctrl: Controller, bus: Bus): HTMLElement {
  const img = h('img', { class: 'target-card__portrait', alt: '' }) as HTMLImageElement
  const name = h('div', { class: 'target-card__name' })
  const level = h('span', { class: 'target-card__level' })
  const fill = h('div', { class: 'hpbar__fill' })
  const hpText = h('span', { class: 'hpbar__text' })
  const bar = h('div', { class: 'hpbar hpbar--target' }, fill, hpText)
  const attack = h('span', { class: 'target-card__attack' })
  const gold = h('span', { class: 'target-card__gold' })
  const exp = h('span', { class: 'target-card__exp' }, `Exp ${MONSTER_EXP}`)
  const statsRow = h('div', { class: 'target-card__stats' },
    h('span', {}, h('img', { class: 'target-card__icon', src: 'assets/ui/hud/ability-swords.png', alt: 'Attack' }), attack),
    h('span', {}, h('img', { class: 'target-card__icon', src: 'assets/ui/hud/gold-coins.png', alt: 'Gold' }), gold),
    exp,
  )
  const el = h('div', { class: 'target-card', hidden: true },
    h('div', { class: 'target-card__frame' }, img),
    h('div', { class: 'target-card__body' }, h('div', { class: 'target-card__title' }, name, level), bar, statsRow),
  )

  const refresh = () => {
    const s = ctrl.getState()
    const sel = s.selection
    const m = sel?.kind === 'monster' ? s.dungeon.monsters.find((x) => x.id === sel.id && x.alive) : undefined
    const n = sel?.kind === 'npc' ? s.dungeon.npcs.find((x) => x.id === sel.id) : undefined
    el.hidden = !m && !n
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
      level.hidden = false
      bar.hidden = false
      statsRow.hidden = false
    }
    else if (n) {
      img.src = `assets/npcs/portraits/${n.type}.png`
      name.textContent = n.type[0].toUpperCase() + n.type.slice(1)
      level.hidden = true
      bar.hidden = true
      statsRow.hidden = true
    }
  }
  bus.on('selected', refresh)
  bus.on('stateChanged', refresh)
  refresh()
  root.append(el)
  return el
}
