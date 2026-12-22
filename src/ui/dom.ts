type Child = Node | string | number | null | undefined | false
type AttrValue = string | number | boolean | null | undefined | ((e: Event) => void)

/** Tiny DOM builder. `on<event>` attrs become listeners; `false`/`null` attrs are skipped. */
export function h(tag: string, attrs: Record<string, AttrValue> = {}, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v === null || v === undefined) continue
    if (typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v)
    else el.setAttribute(k, v === true ? '' : String(v))
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue
    el.append(typeof c === 'object' ? c : String(c))
  }
  return el
}

/**
 * Landscape on a touch device: the rotate notice is up and every input is
 * ignored. Single source of truth: the notice is toggled from this query in
 * JS (rotate-notice.ts), not by a CSS media query. `pointer: coarse` keeps
 * landscape laptop windows playable with the keyboard.
 */
export const LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 899px) and (pointer: coarse)'

/** Keyboard-and-mouse layout. Touch devices (`pointer: coarse`) keep the portrait HUD. */
export const DESKTOP_QUERY = '(pointer: fine)'

export function isDesktopPointer(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DESKTOP_QUERY).matches
}

/** True while a panel is open (Task 13 sets body[data-panel=open]) or the device is in landscape. */
export function inputBlocked(): boolean {
  if (document.body.dataset.panel === 'open') return true
  return typeof window.matchMedia === 'function' && window.matchMedia(LANDSCAPE_QUERY).matches
}

/**
 * Low-latency tap: fires on pointerdown (primary button only), cancels the
 * default (no focus, no emulated mouse/click, no double-tap zoom) and skips
 * while input is blocked. Holding does not repeat.
 */
export function onTap(el: HTMLElement, fn: () => void): void {
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    if (inputBlocked()) return
    fn()
  })
}
