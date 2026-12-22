import { h, LANDSCAPE_QUERY } from './dom'

/**
 * Full-screen "Rotate your device" notice, shown while LANDSCAPE_QUERY
 * matches. While shown it swallows pointer input; `inputBlocked()` makes the
 * controls ignore keys too. Aborting `signal` stops listening to the query.
 */
export function mountRotateNotice(root: HTMLElement, signal?: AbortSignal): HTMLElement {
  const el = h('div', { class: 'rotate-notice', role: 'alert', hidden: true }, h('p', {}, 'Rotate your device'))
  const swallow = (e: Event) => { e.preventDefault(); e.stopPropagation() }
  for (const t of ['pointerdown', 'touchstart', 'click']) el.addEventListener(t, swallow)
  const mq = window.matchMedia(LANDSCAPE_QUERY)
  const sync = () => { el.hidden = !mq.matches }
  mq.addEventListener('change', sync, { signal })
  sync()
  root.append(el)
  return el
}
