import type { Bus } from '../../bridge/bus'
import type { Controller } from '../../bridge/controller'
import { h } from '../dom'

/** What every panel needs: where to mount, who to dispatch to, what to listen on. */
export interface PanelDeps { root: HTMLElement; ctrl: Controller; bus: Bus }

export interface SheetOptions {
  /** Called once when the sheet closes, whatever the cause (✕, tap outside, another sheet opening). */
  onClose?(): void
  /** Extra class on the backdrop, e.g. `sheet--log`. */
  className?: string
  /** Image URL framed at the left of the title (NPCs). */
  portrait?: string
}
export interface Sheet { close(): void; body: HTMLElement }

let current: Sheet | null = null
const openListeners = new Set<() => void>()

/** Calls `fn` whenever a sheet opens (main.ts drops the queued move). Returns the unsubscribe. */
export function onSheetOpen(fn: () => void): () => void {
  openListeners.add(fn)
  return () => { openListeners.delete(fn) }
}

/** Closes the open sheet, if any. */
export function closeSheet(): void {
  current?.close()
}

/** Class for a button that isn't the sheet's main action: dark stone instead of red. */
export const SECONDARY_BTN = 'sheet__btn is-secondary'

/** Panel buttons fire on click: onTap (dom.ts) is muted while a panel is open. */
export function button(label: string, fn: () => void, cls = 'sheet__btn'): HTMLButtonElement {
  const b = h('button', { class: cls, type: 'button' }, label) as HTMLButtonElement
  b.addEventListener('click', fn)
  return b
}

/**
 * Bottom sheet over a backdrop. Only one is open at a time: opening one closes
 * the previous. While open, `body[data-panel=open]` blocks D-pad, skills and keys.
 *
 * Tap-through guard: the D-pad opens sheets on pointerdown, and the browser's
 * click from that same touch can land on whatever button is now under the
 * thumb. Pointer clicks inside the sheet are swallowed until a pointerdown has
 * landed inside it; keyboard-activated clicks (`detail === 0`) always pass.
 */
export function openSheet(root: HTMLElement, title: string, content: HTMLElement, opts: SheetOptions = {}): Sheet {
  closeSheet()
  const body = h('div', { class: 'sheet__body' }, content)
  const close = h('button', { class: 'sheet__close', type: 'button', 'aria-label': 'Close' }, '✕')
  const panel = h('div', { class: 'sheet__panel', role: 'dialog', 'aria-label': title },
    h('div', { class: 'sheet__header' },
      opts.portrait && h('span', { class: 'sheet__portrait' }, h('img', { src: opts.portrait, alt: '' })),
      h('span', { class: 'sheet__title' }, title),
      close,
    ),
    body,
  )
  const backdrop = h('div', { class: `sheet ${opts.className ?? ''}`.trim() }, panel)

  let open = true
  const sheet: Sheet = {
    body,
    close() {
      if (!open) return
      open = false
      backdrop.remove()
      if (current === sheet) {
        current = null
        delete document.body.dataset.panel
      }
      opts.onClose?.()
    },
  }
  let armed = false
  backdrop.addEventListener('pointerdown', () => { armed = true }, true)
  backdrop.addEventListener('click', (e) => {
    if (armed || e.detail === 0) return
    e.preventDefault()
    e.stopPropagation()
  }, true)
  close.addEventListener('click', () => sheet.close())
  backdrop.addEventListener('pointerdown', (e) => {
    if (e.target !== backdrop) return
    e.preventDefault() // no emulated click on whatever is underneath
    sheet.close()
  })

  current = sheet
  document.body.dataset.panel = 'open'
  root.append(backdrop)
  for (const fn of openListeners) fn()
  return sheet
}

/**
 * Renders `render(refresh)` into the sheet body and re-renders it on every
 * `stateChanged` while the sheet is open (or when the panel calls `refresh`);
 * the subscription ends with the sheet.
 */
export function openLiveSheet(
  deps: PanelDeps, title: string, render: (refresh: () => void) => HTMLElement, opts: SheetOptions = {},
): Sheet {
  const wrap = h('div', { class: 'sheet__content' })
  const refresh = () => wrap.replaceChildren(render(refresh))
  refresh()
  let off = () => {}
  const sheet = openSheet(deps.root, title, wrap, { ...opts, onClose: () => { off(); opts.onClose?.() } })
  off = deps.bus.on('stateChanged', refresh)
  return sheet
}
