import { h } from './dom'

/** Closes the run to black over `ms`; the end screen replaces it along with the rest of the UI. */
export function mountDeathFade(root: HTMLElement, ms: number): HTMLElement {
  const el = h('div', { class: 'death-fade' })
  el.style.animationDuration = `${ms}ms`
  root.append(el)
  return el
}
