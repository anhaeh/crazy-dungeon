import { heroes, skills } from '../../data'
import { h } from '../dom'
import { skillArt } from '../skills-bar'
import { introButton, mountScreen } from './main-menu'

export interface ClassSelectOptions { onStart(classId: string): void; onBack(): void }

const CLASSES = ['paladin', 'wizard', 'priest', 'archer'] as const

const stat = (cls: string, src: string, label: string, value: string) =>
  h('span', { class: `class-select__stat class-select__stat--${cls}` }, h('img', { src, alt: '' }), `${label} ${value}`)

/** Starting skill in a small gothic slot, with the same art as the in-game skills bar. */
const skillSlot = (id: string) => {
  const art = skillArt(id)
  return h('span', { class: `class-select__skill${art.glow ? ' is-glow' : ''}`, title: skills[id]?.name ?? id },
    h('img', { class: art.kit ? 'is-kit' : '', src: `/${art.src}`, alt: skills[id]?.name ?? id }))
}

/** Gothic HUD styled button (stat-panel 9-slice) for this screen's actions. */
const gothicButton = (label: string, fn: () => void, primary = false) => {
  const b = introButton(label, fn)
  b.classList.add('gothic-btn')
  if (primary) b.classList.add('gothic-btn--primary')
  return b
}

/**
 * The 4 classes in gothic HUD frames (the in-game layout's kit art); picking one shows its
 * stats, starting skills and passive in a framed panel.
 */
export function showClassSelect(root: HTMLElement, opts: ClassSelectOptions): HTMLElement {
  let selected: string | null = null
  const info = h('div', { class: 'class-select__info' })
  const start = gothicButton('Start Game', () => { if (selected) opts.onStart(selected) }, true)
  const cards = CLASSES.map((id) => {
    const card = h('button', { class: 'class-card', type: 'button', 'data-class': id, 'aria-label': heroes[id].name },
      h('img', { src: `/assets/heroes/${id}.gif`, alt: '' }),
      h('span', { class: 'class-card__name', 'aria-hidden': 'true' }, heroes[id].name))
    card.addEventListener('click', () => pick(id))
    return card
  })

  const render = () => {
    for (const c of cards) c.classList.toggle('is-selected', c.dataset.class === selected)
    start.disabled = !selected
    if (!selected) {
      info.classList.add('is-empty')
      info.replaceChildren(h('h2', {}, 'Select your hero'), h('p', { class: 'class-select__hint' }, 'Tap a portrait to see its stats and skills'))
      return
    }
    info.classList.remove('is-empty')
    const hero = heroes[selected]
    const { health, attack, critical } = hero.initialStats
    const passive = hero.passiveSkills[0]
    info.replaceChildren(
      h('h2', {}, hero.name),
      h('div', { class: 'class-select__stats' },
        stat('hp', '/assets/ui/hud/heart-medallion.png', 'HP', String(health)),
        stat('atk', '/assets/ui/attack__icon.png', 'ATK', String(attack)),
        stat('crit', '/assets/ui/critical__icon.png', 'CRIT', `${Math.round(critical * 100)}%`),
      ),
      h('div', { class: 'class-select__skills' }, ...hero.skills.map(skillSlot)),
      h('p', { class: 'class-select__passive' }, h('span', { class: 'class-select__passive-name' }, passive.name), ` — ${passive.description}`),
    )
  }
  const pick = (id: string) => { selected = id; render() }
  render()

  return mountScreen(root, h('div', { class: 'class-select' },
    h('h1', { class: 'class-select__title' }, 'Choose your class'),
    h('div', { class: 'class-select__grid' }, ...cards),
    info,
    h('div', { class: 'screen__actions' }, start, gothicButton('Back', opts.onBack)),
  ))
}
