// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createToasts, FADE_MS } from '../../src/ui/toasts'

describe('createToasts', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('keeps at most 3 toasts visible and fades each out after 3000 ms', () => {
    const root = document.createElement('div')
    const toasts = createToasts(root, () => {}, () => {})
    for (let i = 1; i <= 5; i++) toasts.push(`msg ${i}`)
    const shown = root.querySelectorAll('.toast')
    expect(shown).toHaveLength(3)
    expect([...shown].map((e) => e.textContent)).toEqual(['msg 3', 'msg 4', 'msg 5'])
    vi.advanceTimersByTime(2999)
    expect(root.querySelectorAll('.toast--out')).toHaveLength(0)
    vi.advanceTimersByTime(1)
    expect(root.querySelectorAll('.toast--out')).toHaveLength(3)
    vi.advanceTimersByTime(FADE_MS)
    expect(root.querySelectorAll('.toast')).toHaveLength(0)
  })

  it('a toast pushed later outlives earlier ones', () => {
    const root = document.createElement('div')
    const toasts = createToasts(root, () => {}, () => {})
    toasts.push('a')
    vi.advanceTimersByTime(1500)
    toasts.push('b')
    vi.advanceTimersByTime(1500 + FADE_MS)
    expect([...root.querySelectorAll('.toast')].map((e) => e.textContent)).toEqual(['b'])
  })

  it('shows the quest log button only while there are no toasts', () => {
    const root = document.createElement('div')
    const onLog = vi.fn()
    const toasts = createToasts(root, onLog, () => {})
    const btn = root.querySelector<HTMLButtonElement>('.log-button')!
    expect(btn.closest('[hidden]') !== null).toBe(false)
    btn.dispatchEvent(new PointerEvent('pointerdown', { button: 0 }))
    expect(onLog).toHaveBeenCalledOnce()
    toasts.push('a')
    expect(btn.closest('[hidden]') !== null).toBe(true)
    vi.advanceTimersByTime(1000)
    toasts.push('b')
    vi.advanceTimersByTime(2000 + FADE_MS)
    expect(btn.closest('[hidden]') !== null).toBe(true) // 'a' is gone, 'b' is still up
    vi.advanceTimersByTime(1000)
    expect(btn.closest('[hidden]') !== null).toBe(false)
  })

  it('tapping a toast dismisses them all and brings back the quest log button', () => {
    const root = document.createElement('div')
    const toasts = createToasts(root, () => {}, () => {})
    const btn = root.querySelector<HTMLButtonElement>('.log-button')!
    toasts.push('a')
    toasts.push('b')
    root.querySelector<HTMLElement>('.toast')!.click()
    expect(root.querySelectorAll('.toast')).toHaveLength(0)
    expect(btn.closest('[hidden]') !== null).toBe(false)
    vi.advanceTimersByTime(1000)
    toasts.push('c')
    vi.advanceTimersByTime(2000 + FADE_MS) // the dismissed toasts' timers must not touch 'c'
    expect([...root.querySelectorAll('.toast')].map((e) => e.textContent)).toEqual(['c'])
    expect(btn.closest('[hidden]') !== null).toBe(true)
  })

  it('puts a bag button right after the quest log one, hidden and shown along with it', () => {
    const root = document.createElement('div')
    const onLog = vi.fn()
    const onBag = vi.fn()
    const toasts = createToasts(root, onLog, onBag)
    const bag = root.querySelector<HTMLButtonElement>('.bag-button')!
    expect(bag.previousElementSibling).toBe(root.querySelector('.log-button'))
    expect(bag.getAttribute('aria-label')).toBe('Bag')
    bag.dispatchEvent(new PointerEvent('pointerdown', { button: 0 }))
    expect(onBag).toHaveBeenCalledOnce()
    expect(onLog).not.toHaveBeenCalled()
    toasts.push('a')
    expect(bag.closest('[hidden]')).not.toBeNull()
    vi.advanceTimersByTime(3000 + FADE_MS)
    expect(bag.closest('[hidden]')).toBeNull()
  })
})
