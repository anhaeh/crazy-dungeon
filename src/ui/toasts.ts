import { h, onTap } from './dom'

const MAX_VISIBLE = 3
const LIFETIME_MS = 3000
/** Fade-out after the lifetime; matches `.toast--out` in overlay.css. */
export const FADE_MS = 400

/** Messages above the skills bar; while there are none, the quest log and bag buttons take their place. */
export function createToasts(root: HTMLElement, onLog: () => void, onBag: () => void): { push(text: string): void } {
  const list = h('div', { class: 'toasts', 'aria-live': 'polite' })
  const logButton = h('button', { class: 'log-button ui-control', type: 'button', 'aria-label': 'Quest log' })
  onTap(logButton, onLog)
  const bagButton = h('button', { class: 'bag-button ui-control', type: 'button', 'aria-label': 'Bag' })
  onTap(bagButton, onBag)
  const buttons = h('div', { class: 'hud-buttons' }, logButton, bagButton)
  // Tapping any message dismisses them all. `click`, not onTap: it must also work over an open
  // sheet, and removing on pointerdown would let the tap's click land on whatever is underneath.
  list.addEventListener('click', () => {
    list.replaceChildren()
    buttons.hidden = false
  })
  root.append(list, buttons)
  return {
    push(text) {
      const el = h('div', { class: 'toast' }, text)
      list.append(el)
      buttons.hidden = true
      while (list.children.length > MAX_VISIBLE) list.firstElementChild!.remove()
      setTimeout(() => {
        el.classList.add('toast--out')
        setTimeout(() => {
          el.remove()
          buttons.hidden = list.children.length > 0
        }, FADE_MS)
      }, LIFETIME_MS)
    },
  }
}
