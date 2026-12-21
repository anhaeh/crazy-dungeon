import { h } from './dom'

/**
 * Full-screen "Rotate your device" notice. Shown purely by CSS
 * (`orientation: landscape` and height < 900 px); while shown it swallows
 * pointer input, and `inputBlocked()` makes the controls ignore keys too.
 */
export function mountRotateNotice(root: HTMLElement): HTMLElement {
  const el = h('div', { class: 'rotate-notice', role: 'alert' }, h('p', {}, 'Rotate your device'))
  const swallow = (e: Event) => { e.preventDefault(); e.stopPropagation() }
  for (const t of ['pointerdown', 'touchstart', 'click']) el.addEventListener(t, swallow)
  root.append(el)
  return el
}
