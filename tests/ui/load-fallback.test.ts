// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { showLoadScreen } from '../../src/ui/screens/load'

// An unexpected failure while decoding (not a SaveError): e.g. a browser API missing.
vi.mock('../../src/core/save', async (orig) => ({
  ...(await orig<typeof import('../../src/core/save')>()),
  decodeSave: vi.fn(async () => { throw new TypeError('boom') }),
}))

let root: HTMLElement
beforeEach(() => { root = document.createElement('div'); document.body.append(root) })
afterEach(() => { root.remove(); vi.restoreAllMocks() })

describe('load screen, unexpected decode failure', () => {
  it('logs it and shows "Could not load this save" instead of failing silently', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const onLoad = vi.fn()
    showLoadScreen(root, { onLoad, onBack: () => {} })
    const ta = root.querySelector<HTMLTextAreaElement>('.load__code')!
    ta.value = 'abc.00000000'
    ;[...root.querySelectorAll('button')].find((b) => b.textContent === 'Load')!.click()
    await vi.waitFor(() => expect(root.querySelector('.load__error')!.textContent).toBe('Could not load this save'))
    expect(err).toHaveBeenCalledWith(expect.any(TypeError))
    expect(onLoad).not.toHaveBeenCalled()
  })
})
