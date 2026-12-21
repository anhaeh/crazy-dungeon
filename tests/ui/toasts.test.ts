// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createToasts } from '../../src/ui/toasts'

describe('createToasts', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('keeps at most 3 toasts visible and removes each after 2000 ms', () => {
    const root = document.createElement('div')
    const toasts = createToasts(root)
    for (let i = 1; i <= 5; i++) toasts.push(`msg ${i}`)
    const shown = root.querySelectorAll('.toast')
    expect(shown).toHaveLength(3)
    expect([...shown].map((e) => e.textContent)).toEqual(['msg 3', 'msg 4', 'msg 5'])
    vi.advanceTimersByTime(2000)
    expect(root.querySelectorAll('.toast')).toHaveLength(0)
  })

  it('a toast pushed later outlives earlier ones', () => {
    const root = document.createElement('div')
    const toasts = createToasts(root)
    toasts.push('a')
    vi.advanceTimersByTime(1500)
    toasts.push('b')
    vi.advanceTimersByTime(500)
    expect([...root.querySelectorAll('.toast')].map((e) => e.textContent)).toEqual(['b'])
  })
})
