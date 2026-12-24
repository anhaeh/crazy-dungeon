import { CAMPAIGN_KILLS, CAMPAIGN_MAPS, campaignOrder, MAP_NAMES, MAP_THEME } from '../../core/rules/campaign'
import type { CampaignMap, DungeonTheme } from '../../core/types'
import { monsters } from '../../data'
import { h } from '../dom'
import { introButton, mountScreen } from './main-menu'

export interface MapSelectOptions { hero: string; onPick(map: CampaignMap): void; onBack(): void }

const BLURBS: Record<CampaignMap, string> = {
  village: 'A quiet hamlet whose cellars open onto winding caves.',
  swamp: 'A fetid bog of black water, reeds and drowned roots.',
  crypt: 'Cold halls of tombs and statues where the dead do not rest.',
  frozen_village: 'A snowed-in village above overgrown ruins.',
  ashen_town: 'A burnt town on scorched rock, beside rivers of lava.',
  ruins: 'Broken arches and a still pool under the open sky.',
}

/** Regular monsters that live in a theme. */
export const natives = (theme: DungeonTheme) =>
  Object.entries(monsters).filter(([id, m]) => !id.startsWith('boss_') && m.habitats.includes(theme)).map(([, m]) => m)

const gothicButton = (label: string, fn: () => void, primary = false) => {
  const b = introButton(label, fn)
  b.classList.add('gothic-btn')
  if (primary) b.classList.add('gothic-btn--primary')
  return b
}

const portraits = (map: CampaignMap) => natives(MAP_THEME[map]).map((m) =>
  h('img', { src: `/assets/monsters/portraits/${m.image}.png`, alt: m.name, title: m.name }))

/** Campaign Mode: the 6 territories as voxel dioramas; picking one shows its creatures and the road ahead. */
export function showMapSelect(root: HTMLElement, opts: MapSelectOptions): HTMLElement {
  let selected: CampaignMap | null = null
  const info = h('div', { class: 'class-select__info map-select__info' })
  const choose = gothicButton('Choose Map', () => { if (selected) opts.onPick(selected) }, true)
  const back = gothicButton('Back', opts.onBack)
  back.classList.add('map-select__back')
  const cards = CAMPAIGN_MAPS.map((id) => {
    const card = h('button', { class: 'class-card map-card', type: 'button', 'data-map': id, 'aria-label': MAP_NAMES[id] },
      h('img', { class: 'map-card__scene', src: `/assets/campaign/${id}.png`, alt: '' }),
      h('span', { class: 'class-card__name', 'aria-hidden': 'true' }, MAP_NAMES[id]),
      h('span', { class: 'map-card__monsters', 'aria-hidden': 'true' }, ...portraits(id).slice(0, 8)))
    card.addEventListener('click', () => { selected = id; render() })
    return card
  })

  const render = () => {
    for (const c of cards) {
      const on = c.dataset.map === selected
      c.classList.toggle('is-selected', on)
      c.setAttribute('aria-pressed', String(on))
    }
    choose.disabled = !selected
    if (!selected) {
      info.classList.add('is-empty')
      info.replaceChildren(h('h2', {}, 'Select a territory'), h('p', { class: 'class-select__hint' }, `Slay ${CAMPAIGN_KILLS} monsters in each territory to travel to the next`))
      return
    }
    info.classList.remove('is-empty')
    info.replaceChildren(
      h('h2', {}, MAP_NAMES[selected]),
      h('p', { class: 'class-select__passive' }, BLURBS[selected]),
      h('div', { class: 'map-select__monsters' }, ...portraits(selected)),
      h('p', { class: 'class-select__hint map-select__route' }, campaignOrder(selected).map((t) => MAP_NAMES[t]).join(' → ')),
    )
  }
  render()

  return mountScreen(root, h('div', { class: 'class-select map-select' },
    h('img', { class: 'map-select__rider', src: `/assets/campaign/riders/${opts.hero}.png`, alt: '' }),
    back,
    h('h1', { class: 'class-select__title' }, 'Choose your territory'),
    h('div', { class: 'class-select__grid map-select__grid' }, ...cards),
    h('div', { class: 'map-select__side' }, info, choose),
  ))
}
