import { version } from '../../../package.json'
import { h } from '../dom'

export interface MainMenuOptions {
  onNew(): void
  onAdventure?(): void
  onCampaign?(): void
  onBestiary?(): void
  onLoad?(): void
  /** Shown under the buttons, e.g. why a `#save=` link did not load. */
  error?: string
}

const UI = '/assets/ui/'
const HOME = `${UI}home/`

/** Screen button on the old `intro__btn.png` art. Fires on click (a tap on touch). */
export function introButton(label: string, fn: () => void): HTMLButtonElement {
  const b = h('button', { class: 'intro-btn', type: 'button' }, label) as HTMLButtonElement
  b.addEventListener('click', () => { if (!b.disabled) fn() })
  return b
}

/** Replaces `root`'s content with a screen element (pointer-events on). */
export function mountScreen(root: HTMLElement, screen: HTMLElement): HTMLElement {
  screen.classList.add('screen')
  root.replaceChildren(screen)
  return screen
}

/** Illustrated home card: art, iron/gold frames, and a label plate. The whole card is the control. */
function homeCard(label: string, art: string, fn: () => void): HTMLButtonElement {
  const b = h('button', { class: 'home-card', type: 'button' },
    h('span', { class: 'home-card__art-wrap' },
      h('img', { class: 'home-card__art', src: `${HOME}${art}`, alt: '' })),
    h('img', { class: 'home-card__frame home-card__frame--default', src: `${HOME}card_frame_default.png`, alt: '' }),
    h('img', { class: 'home-card__frame home-card__frame--active', src: `${HOME}card_frame_active.png`, alt: '' }),
    h('span', { class: 'home-card__label' },
      h('img', { class: 'home-card__label-art', src: `${HOME}card_label_frame.png`, alt: '' }),
      label),
  ) as HTMLButtonElement
  b.addEventListener('click', () => { if (!b.disabled) fn() })
  return b
}

/** Cinematic home: painted backdrop, animated skull, original logo, five option cards. */
export function showMainMenu(root: HTMLElement, opts: MainMenuOptions): HTMLElement {
  return mountScreen(root, h('div', { class: 'intro' },
    h('img', { class: 'intro__bg intro__bg--desktop', src: `${HOME}bg-desktop.png`, alt: '' }),
    h('img', { class: 'intro__bg intro__bg--mobile', src: `${HOME}bg-mobile.png`, alt: '' }),
    h('img', { class: 'intro__skull', src: `${UI}intro__skullHead.gif`, alt: '' }),
    h('img', { class: 'intro__title', src: `${UI}intro__title.png`, alt: 'Crazy Dungeons' }),
    h('div', { class: 'intro__menu' },
      homeCard('Enter the Dungeon', 'enter_dungeon.png', opts.onNew),
      opts.onAdventure && homeCard('Adventure Mode', 'adventure_mode.png', opts.onAdventure),
      opts.onCampaign && homeCard('Campaign', 'campaign.png', opts.onCampaign),
      opts.onBestiary && homeCard('Bestiary', 'bestiary.png', opts.onBestiary),
      opts.onLoad && homeCard('Load', 'load.png', opts.onLoad),
    ),
    opts.error && h('p', { class: 'intro__error', role: 'alert' }, opts.error),
    h('span', { class: 'intro__version' }, `v${version}`),
  ))
}
