import { version } from '../../../package.json'
import { h } from '../dom'

export interface MainMenuOptions {
  onNew(): void
  onAdventure?(): void
  onBestiary?(): void
  onLoad?(): void
  /** Shown under the buttons, e.g. why a `#save=` link did not load. */
  error?: string
}

const UI = '/assets/ui/'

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

/** Old intro: skull head, title, fire and hands over the brick background; menu frame with Enter the Dungeon, Adventure Mode and Load. */
export function showMainMenu(root: HTMLElement, opts: MainMenuOptions): HTMLElement {
  return mountScreen(root, h('div', { class: 'intro' },
    h('img', { class: 'intro__skull', src: `${UI}intro__skullHead.gif`, alt: '' }),
    h('img', { class: 'intro__title', src: `${UI}intro__title.png`, alt: 'Crazy Dungeons' }),
    h('img', { class: 'intro__fire', src: `${UI}intro__fire.gif`, alt: '' }),
    h('img', { class: 'intro__hands', src: `${UI}intro__hands.gif`, alt: '' }),
    h('div', { class: 'intro__menu' },
      introButton('Enter the Dungeon', opts.onNew),
      opts.onAdventure && introButton('Adventure Mode', opts.onAdventure),
      opts.onBestiary && introButton('Bestiary', opts.onBestiary),
      opts.onLoad && introButton('Load', opts.onLoad),
      opts.error && h('p', { class: 'intro__error', role: 'alert' }, opts.error),
    ),
    h('span', { class: 'intro__version' }, `v${version}`),
  ))
}
