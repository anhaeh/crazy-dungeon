import { heroes, skills } from '../../data'
import { stats } from '../../core/stats'
import { h } from '../dom'
import { openLiveSheet, type PanelDeps } from './sheet'

const pct = (n: number) => `${Math.trunc(n * 100)}%`
const row = (label: string, base: string | number, total: string | number) =>
  h('div', { class: 'stats__row' }, h('span', { class: 'stats__label' }, label), h('span', {}, `${base} → ${total}`))

/** Class, level, exp, ATK/HP/CRIT (base → with items), passive and skills. */
export function openStats(deps: PanelDeps): void {
  openLiveSheet(deps, 'Stats', () => {
    const p = deps.ctrl.getState().player
    const hero = heroes[p.classId]
    const st = stats(p)
    return h('div', { class: 'stats' },
      h('div', { class: 'stats__class' }, `${hero.name} · Level ${p.level}`),
      h('div', { class: 'stats__row' }, h('span', { class: 'stats__label' }, 'EXP'), h('span', {}, `${p.exp}/${p.nextLevelExp}`)),
      h('div', { class: 'stats__section' }, 'Base → with items'),
      row('ATK', p.baseAttack, st.attack),
      row('HP', p.baseHealth, st.maxHealth),
      row('CRIT', pct(p.baseCritical), pct(st.critical)),
      row('GOLD', 'x1', `x${st.goldMultiplier}`),
      h('div', { class: 'stats__section' }, 'Passive'),
      ...hero.passiveSkills.map((ps) => h('div', { class: 'skill-line' },
        h('img', { class: 'skill-line__icon', src: `assets/skills/${ps.image}`, alt: '' }),
        h('div', {}, h('div', { class: 'skill-line__name' }, ps.name), h('div', { class: 'item-desc' }, ps.description)),
      )),
      h('div', { class: 'stats__section' }, 'Skills'),
      ...p.skills.map((slot) => {
        const def = skills[slot.id]
        return h('div', { class: 'skill-line' },
          h('img', { class: 'skill-line__icon', src: `assets/skills/${def.image}`, alt: '' }),
          h('div', {},
            h('div', { class: 'skill-line__name' }, `${def.name} `, h('span', { class: 'skill-line__charges' }, `${slot.charges}/${def.points}`)),
            h('div', { class: 'item-desc' }, def.description),
          ),
        )
      }),
    )
  })
}
