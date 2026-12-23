import { h } from '../dom'
import { whatsappUrl } from '../share'
import { introButton, mountScreen } from './main-menu'

export interface EndScreenOptions {
  won: boolean; dungeon: number; level: number; gold: number; score: number
  /** The message the Share button sends. */
  shareText: string
  onMenu(): void
}

/** Run summary after death or the boss_7 kill. */
export function showEndScreen(root: HTMLElement, o: EndScreenOptions): HTMLElement {
  const row = (label: string, value: number) => h('div', { class: 'end-screen__row' }, h('dt', {}, label), h('dd', {}, String(value)))
  return mountScreen(root, h('div', { class: `end-screen ${o.won ? 'is-won' : 'is-dead'}` },
    h('h1', {}, o.won ? 'Victory!' : 'You died'),
    h('dl', { class: 'end-screen__summary' },
      row('Dungeon', o.dungeon), row('Level', o.level), row('Gold', o.gold), row('Score', o.score)),
    h('div', { class: 'screen__actions' },
      introButton('Share', () => { window.open(whatsappUrl(o.shareText), '_blank', 'noopener') }),
      introButton('Main Menu', o.onMenu)),
  ))
}
