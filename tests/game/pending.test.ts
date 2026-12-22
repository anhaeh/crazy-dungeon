import { describe, expect, it, vi } from 'vitest'
import { Pending } from '../../src/game/render3d/pending'

describe('Pending', () => {
  it('resolves when the effect finishes, and does not cancel it later', async () => {
    const p = new Pending()
    const stop = vi.fn()
    let finish!: () => void
    const effect = p.run((done) => { finish = done; return stop })
    finish()
    await effect
    p.cancelAll()
    expect(stop).not.toHaveBeenCalled()
  })
  it('stops and resolves every running effect on cancelAll', async () => {
    const p = new Pending()
    const stops = [vi.fn(), vi.fn()]
    const effects = stops.map((stop) => p.run(() => stop))
    p.cancelAll()
    await Promise.all(effects) // would hang if a cancelled effect never settled
    for (const stop of stops) expect(stop).toHaveBeenCalledTimes(1)
  })
  it('accepts an effect that finishes at once', async () => {
    const p = new Pending()
    const stop = vi.fn()
    await p.run((done) => { done(); return stop })
    p.cancelAll()
    expect(stop).not.toHaveBeenCalled()
  })
})
