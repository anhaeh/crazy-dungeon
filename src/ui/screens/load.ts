import { SaveError, decodeSave, type SaveData } from '../../core/save'
import { h } from '../dom'
import { introButton, mountScreen } from './main-menu'

export interface LoadScreenOptions { onLoad(d: SaveData): void; onBack(): void }

/** Paste a save code → Load. A bad code shows why and leaves everything else as it was. */
export function showLoadScreen(root: HTMLElement, opts: LoadScreenOptions): HTMLElement {
  const code = h('textarea', {
    class: 'load__code', rows: 5, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off',
    placeholder: 'Paste your save code', 'aria-label': 'Save code',
  }) as HTMLTextAreaElement
  const error = h('p', { class: 'load__error', role: 'alert' })
  code.addEventListener('input', () => { error.textContent = '' })
  let busy = false
  const load = async () => {
    if (busy) return
    busy = true
    let data: SaveData
    try {
      data = await decodeSave(code.value)
    } catch (e) {
      if (!(e instanceof SaveError)) console.error(e) // a bug or a missing browser API, not a bad code
      error.textContent = e instanceof SaveError ? e.message : 'Could not load this save'
      return
    } finally {
      busy = false
    }
    opts.onLoad(data) // outside the try: a failure starting the run is a bug, not a bad code
  }
  return mountScreen(root, h('div', { class: 'load' },
    h('h1', {}, 'Load'),
    code,
    error,
    h('div', { class: 'screen__actions' }, introButton('Load', () => { void load() }), introButton('Back', opts.onBack)),
  ))
}
