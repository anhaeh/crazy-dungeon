import { h } from './dom'

const MAX_VISIBLE = 3
const LIFETIME_MS = 2000

export function createToasts(root: HTMLElement): { push(text: string): void } {
  const list = h('div', { class: 'toasts', 'aria-live': 'polite' })
  root.append(list)
  return {
    push(text) {
      const el = h('div', { class: 'toast' }, text)
      list.append(el)
      while (list.children.length > MAX_VISIBLE) list.firstElementChild!.remove()
      setTimeout(() => el.remove(), LIFETIME_MS)
    },
  }
}
