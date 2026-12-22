import { h, onTap } from './dom'

const MAX_VISIBLE = 3
const LIFETIME_MS = 3000
/** Fade-out after the lifetime; matches `.toast--out` in overlay.css. */
export const FADE_MS = 400

/** Messages above the skills bar; while there are none, the quest log button takes their place. */
export function createToasts(root: HTMLElement, onLog: () => void): { push(text: string): void } {
  const list = h('div', { class: 'toasts', 'aria-live': 'polite' })
  const logButton = h('button', { class: 'log-button ui-control', type: 'button', 'aria-label': 'Quest log' })
  onTap(logButton, onLog)
  // Tapping any message dismisses them all. `click`, not onTap: it must also work over an open
  // sheet, and removing on pointerdown would let the tap's click land on whatever is underneath.
  list.addEventListener('click', () => {
    list.replaceChildren()
    logButton.hidden = false
  })
  root.append(list, logButton)
  return {
    push(text) {
      const el = h('div', { class: 'toast' }, text)
      list.append(el)
      logButton.hidden = true
      while (list.children.length > MAX_VISIBLE) list.firstElementChild!.remove()
      setTimeout(() => {
        el.classList.add('toast--out')
        setTimeout(() => {
          el.remove()
          logButton.hidden = list.children.length > 0
        }, FADE_MS)
      }, LIFETIME_MS)
    },
  }
}
