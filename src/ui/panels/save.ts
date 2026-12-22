import QRCode from 'qrcode'
import { encodeSave } from '../../core/save'
import { h } from '../dom'
import { button, openSheet, type PanelDeps } from './sheet'

export interface SaveOptions {
  /** Renders `text` as a QR image URL (injectable for tests). */
  qr?(text: string): Promise<string>
}

const qrDataUrl = (text: string) => QRCode.toDataURL(text, { margin: 2, scale: 4, errorCorrectionLevel: 'L' })

/** Link that opens the game and loads `code` (main.ts reads `#save=`). */
export const saveLink = (code: string): string => `${location.origin}${location.pathname}#save=${code}`

/** Save sheet: QR of the `#save=` link, the code in a read-only box and Copy. Saves the dungeon entry snapshot. */
export function openSave(deps: PanelDeps, opts: SaveOptions = {}): void {
  const s = deps.ctrl.getState()
  const data = s.entrySnapshot
  if (s.phase !== 'playing' || !data) return
  const img = h('img', { class: 'save__qr', alt: 'Save QR code' }) as HTMLImageElement
  const code = h('textarea', { class: 'save__code', readonly: true, rows: 4, spellcheck: 'false', 'aria-label': 'Save code' }) as HTMLTextAreaElement
  code.addEventListener('focus', () => code.select())
  const error = h('p', { class: 'save__error', role: 'alert' })
  const copy = button('Copy', () => { void copyCode() })
  const copyCode = async () => {
    if (!code.value) return
    try {
      await navigator.clipboard.writeText(code.value)
      copy.textContent = 'Copied'
    } catch {
      code.focus()
      code.select() // the player copies it by hand
      copy.textContent = 'Select & copy'
    }
  }
  openSheet(deps.root, 'Save', h('div', { class: 'save' },
    img,
    error,
    h('p', { class: 'save__note' }, `Resumes at the start of dungeon ${data.dungeonNumber}`),
    code,
    h('div', { class: 'sheet__actions' }, copy),
  ))
  const fail = (text: string) => { img.remove(); error.textContent = text }
  encodeSave(data).then(async (c) => {
    code.value = c
    try {
      img.src = await (opts.qr ?? qrDataUrl)(saveLink(c))
    } catch {
      fail('Could not create the QR code')
    }
  }, () => fail('Could not create the save code'))
}
