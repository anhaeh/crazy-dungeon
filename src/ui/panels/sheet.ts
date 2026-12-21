import type { Bus } from '../../bridge/bus'
import type { Controller } from '../../bridge/controller'
import { h } from '../dom'

/** What every panel needs: where to mount, who to dispatch to, what to listen on. */
export interface PanelDeps { root: HTMLElement; ctrl: Controller; bus: Bus }

export interface SheetOptions {
  /** Called once when the sheet closes, whatever the cause (✕, tap outside, another sheet opening). */
  onClose?(): void
  /** Extra class on the backdrop, e.g. `sheet--dialog`. */
  className?: string
}
export interface Sheet { close(): void; body: HTMLElement }

let current: Sheet | null = null

/** Closes the open sheet, if any. */
export function closeSheet(): void {
  current?.close()
}

/** Panel buttons fire on click: onTap (dom.ts) is muted while a panel is open. */
export function button(label: string, fn: () => void, cls = 'sheet__btn'): HTMLButtonElement {
  const b = h('button', { class: cls, type: 'button' }, label) as HTMLButtonElement
  b.addEventListener('click', fn)
  return b
}

/**
 * Bottom sheet over a backdrop. Only one is open at a time: opening one closes
 * the previous. While open, `body[data-panel=open]` blocks D-pad, skills and keys.
 */
export function openSheet(root: HTMLElement, title: string, content: HTMLElement, opts: SheetOptions = {}): Sheet {
  closeSheet()
  const body = h('div', { class: 'sheet__body' }, content)
  const close = h('button', { class: 'sheet__close', type: 'button', 'aria-label': 'Close' }, '✕')
  const panel = h('div', { class: 'sheet__panel', role: 'dialog', 'aria-label': title },
    h('div', { class: 'sheet__header' }, h('span', { class: 'sheet__title' }, title), close),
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
  close.addEventListener('click', () => sheet.close())
  backdrop.addEventListener('pointerdown', (e) => {
    if (e.target !== backdrop) return
    e.preventDefault() // no emulated click on whatever is underneath
    sheet.close()
  })

  current = sheet
  document.body.dataset.panel = 'open'
  root.append(backdrop)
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
