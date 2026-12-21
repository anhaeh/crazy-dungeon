import { heroes } from '../../data'
import { h } from '../dom'
import { introButton, mountScreen } from './main-menu'

export interface ClassSelectOptions { onStart(classId: string): void; onBack(): void }

const CLASSES = ['paladin', 'wizard', 'priest', 'archer'] as const

const stat = (icon: string, label: string, value: string) =>
  h('span', { class: 'class-select__stat' }, h('img', { src: `/assets/ui/${icon}__icon.png`, alt: '' }), `${label} ${value}`)

/** The 4 classes with their animated hero GIF; picking one shows its stats and passive. */
export function showClassSelect(root: HTMLElement, opts: ClassSelectOptions): HTMLElement {
  let selected: string | null = null
  const info = h('div', { class: 'class-select__info' })
  const start = introButton('Start Game', () => { if (selected) opts.onStart(selected) })
  const cards = CLASSES.map((id) => {
    const card = h('button', { class: 'class-card', type: 'button', 'data-class': id, 'aria-label': heroes[id].name },
      h('img', { src: `/assets/heroes/${id}.gif`, alt: '' }))
    card.addEventListener('click', () => pick(id))
    return card
  })

  const render = () => {
    for (const c of cards) c.classList.toggle('is-selected', c.dataset.class === selected)
    start.disabled = !selected
    if (!selected) { info.replaceChildren(h('h2', {}, 'Select your hero')); return }
    const hero = heroes[selected]
    const { health, attack, critical } = hero.initialStats
    const passive = hero.passiveSkills[0]
    info.replaceChildren(
      h('h2', {}, hero.name),
      h('div', { class: 'class-select__stats' },
        stat('health', 'HP', String(health)),
        stat('attack', 'ATK', String(attack)),
        stat('critical', 'CRIT', `${Math.round(critical * 100)}%`),
      ),
      h('p', { class: 'class-select__passive' }, h('span', { class: 'class-select__passive-name' }, passive.name), ` — ${passive.description}`),
    )
  }
  const pick = (id: string) => { selected = id; render() }
  render()

  return mountScreen(root, h('div', { class: 'class-select' },
    h('h1', {}, 'Choose your class'),
    info,
    h('div', { class: 'class-select__grid' }, ...cards),
    h('div', { class: 'screen__actions' }, start, introButton('Back', opts.onBack)),
  ))
}
