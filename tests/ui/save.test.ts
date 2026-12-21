// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBus } from '../../src/bridge/bus'
import type { Controller } from '../../src/bridge/controller'
import { decodeSave, encodeSave } from '../../src/core/save'
import type { GameState } from '../../src/core/types'
import { openMenu } from '../../src/ui/panels/menu'
import { openSave } from '../../src/ui/panels/save'
import { closeSheet } from '../../src/ui/panels/sheet'
import { showLoadScreen } from '../../src/ui/screens/load'
import { showMainMenu } from '../../src/ui/screens/main-menu'
import { setup } from '../core/helpers'

const ctrlOf = (s: GameState): Controller => ({ dispatch: () => {}, setAnimating: () => {}, clearPending: () => {}, getState: () => s })
const q = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)
const btn = (text: string) => [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === text)

let root: HTMLElement
beforeEach(() => { root = document.createElement('div'); document.body.append(root) })
afterEach(() => { closeSheet(); root.remove(); delete document.body.dataset.panel })

describe('menu → Save', () => {
  it('opens the Save sheet while playing', () => {
    const s = setup()
    openMenu({ root, ctrl: ctrlOf(s), bus: createBus() }, { onRetreat: () => {}, log: { entries: () => [] } })
    btn('Save')!.click()
    expect(q('.sheet__title')!.textContent).toBe('Save')
  })
  it('is disabled once the run is over', () => {
    const s = setup()
    s.phase = 'dead'
    openMenu({ root, ctrl: ctrlOf(s), bus: createBus() }, { onRetreat: () => {}, log: { entries: () => [] } })
    expect(btn('Save')!.disabled).toBe(true)
  })
})

describe('Save sheet', () => {
  it('shows the entry snapshot code, a QR of the #save= link and the resume note', async () => {
    const s = setup()
    openSave({ root, ctrl: ctrlOf(s), bus: createBus() }, { qr: async (text) => `data:qr,${encodeURIComponent(text)}` })
    expect(q('.save__note')!.textContent).toBe(`Resumes at the start of dungeon ${s.dungeon.number}`)
    await vi.waitFor(() => expect(q<HTMLTextAreaElement>('.save__code')!.value).not.toBe(''))
    const code = q<HTMLTextAreaElement>('.save__code')!.value
    expect(q<HTMLTextAreaElement>('.save__code')!.readOnly).toBe(true)
    expect(await decodeSave(code)).toEqual(s.entrySnapshot)
    await vi.waitFor(() => expect(q<HTMLImageElement>('.save__qr')!.getAttribute('src')).toBe(
      `data:qr,${encodeURIComponent(`${location.origin}${location.pathname}#save=${code}`)}`))
  })
  it('Copy writes the code to the clipboard', async () => {
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    openSave({ root, ctrl: ctrlOf(setup()), bus: createBus() }, { qr: async () => 'data:,' })
    await vi.waitFor(() => expect(q<HTMLTextAreaElement>('.save__code')!.value).not.toBe(''))
    btn('Copy')!.click()
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(q<HTMLTextAreaElement>('.save__code')!.value))
    await vi.waitFor(() => expect(btn('Copied')).toBeDefined())
  })
  it('Copy without a clipboard API selects the code for a manual copy', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    openSave({ root, ctrl: ctrlOf(setup()), bus: createBus() }, { qr: async () => 'data:,' })
    const ta = q<HTMLTextAreaElement>('.save__code')!
    await vi.waitFor(() => expect(ta.value).not.toBe(''))
    btn('Copy')!.click()
    await vi.waitFor(() => expect(btn('Select & copy')).toBeDefined())
    expect(document.activeElement).toBe(ta)
    expect([ta.selectionStart, ta.selectionEnd]).toEqual([0, ta.value.length])
  })
  it('shows an error line if the QR cannot be made (no unhandled rejection)', async () => {
    openSave({ root, ctrl: ctrlOf(setup()), bus: createBus() }, { qr: async () => { throw new Error('too big') } })
    await vi.waitFor(() => expect(q('.save__error')!.textContent).toBe('Could not create the QR code'))
    expect(q<HTMLTextAreaElement>('.save__code')!.value).not.toBe('') // the text code still works
  })
})

describe('load screen', () => {
  const type = (text: string) => {
    const ta = q<HTMLTextAreaElement>('.load__code')!
    ta.value = text
    ta.dispatchEvent(new Event('input'))
  }
  it('shows Invalid save code and stays on the screen for a bad code', async () => {
    const onLoad = vi.fn()
    showLoadScreen(root, { onLoad, onBack: () => {} })
    type('hola')
    btn('Load')!.click()
    await vi.waitFor(() => expect(q('.load__error')!.textContent).toBe('Invalid save code'))
    expect(onLoad).not.toHaveBeenCalled()
    expect(q('.load')).not.toBeNull()
  })
  it('shows Save from another version for a v2 code', async () => {
    showLoadScreen(root, { onLoad: () => {}, onBack: () => {} })
    type(await encodeSave({ ...setup().entrySnapshot!, v: 2 as 1 }))
    btn('Load')!.click()
    await vi.waitFor(() => expect(q('.load__error')!.textContent).toBe('Save from another version'))
  })
  it('loads a valid code and goes Back', async () => {
    const onLoad = vi.fn()
    const onBack = vi.fn()
    const d = setup().entrySnapshot!
    showLoadScreen(root, { onLoad, onBack })
    type(await encodeSave(d))
    btn('Load')!.click()
    await vi.waitFor(() => expect(onLoad).toHaveBeenCalledWith(d))
    btn('Back')!.click()
    expect(onBack).toHaveBeenCalledOnce()
  })
  it('lets a failure inside onLoad surface instead of showing it as a bad code', async () => {
    const onLoad = vi.fn(() => { throw new Error('render bug') })
    showLoadScreen(root, { onLoad, onBack: () => {} })
    type(await encodeSave(setup().entrySnapshot!))
    // The bug must escape as an unhandled rejection; capture it here instead of failing the run.
    const runner = process.listeners('unhandledRejection')
    process.removeAllListeners('unhandledRejection')
    const escaped: unknown[] = []
    process.on('unhandledRejection', (e) => escaped.push(e))
    try {
      btn('Load')!.click()
      await vi.waitFor(() => expect(escaped).toHaveLength(1))
    } finally {
      process.removeAllListeners('unhandledRejection')
      for (const l of runner) process.on('unhandledRejection', l)
    }
    expect((escaped[0] as Error).message).toBe('render bug')
    expect(q('.load__error')!.textContent).toBe('')
  })
  it('the main menu can show an error (failed #save= link)', () => {
    showMainMenu(root, { onNew: () => {}, onLoad: () => {}, error: 'Invalid save code' })
    expect(q('.intro__error')!.textContent).toBe('Invalid save code')
  })
})
