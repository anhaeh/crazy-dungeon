import { h } from '../dom'
import { button, closeSheet, openSheet } from './sheet'

/** Yes/no sheet. Resolves true on Confirm; false on Cancel, ✕, tap outside or another sheet opening. */
export function confirm(root: HTMLElement, text: string): Promise<boolean> {
  return new Promise((resolve) => {
    let answer = false
    const content = h('div', { class: 'confirm' },
      h('p', { class: 'confirm__text' }, text),
      h('div', { class: 'sheet__actions' },
        button('Cancel', () => closeSheet()),
        button('Confirm', () => { answer = true; closeSheet() }),
      ),
    )
    openSheet(root, 'Warning', content, { onClose: () => resolve(answer) })
  })
}
