import { describe, it, expect } from 'vitest'
import { createRng } from '../../src/core/rng'

describe('createRng', () => {
  it('produces the same sequence for the same seed', () => {
    const a = createRng(42)
    const b = createRng(42)
    const sa = Array.from({ length: 20 }, () => a.next())
    const sb = Array.from({ length: 20 }, () => b.next())
    expect(sa).toEqual(sb)
    sa.forEach((n) => {
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThan(1)
    })
  })

  it('differs across seeds', () => {
    expect(createRng(1).next()).not.toBe(createRng(2).next())
  })

  it('int is inclusive on both ends', () => {
    const rng = createRng(42)
    const seen = new Set<number>()
    for (let i = 0; i < 1000; i++) seen.add(rng.int(1, 3))
    expect([...seen].sort()).toEqual([1, 2, 3])
  })

  it('pick returns members and throws on empty', () => {
    const rng = createRng(7)
    for (let i = 0; i < 50; i++) expect(['a', 'b', 'c']).toContain(rng.pick(['a', 'b', 'c']))
    expect(() => rng.pick([])).toThrow()
  })

  it('seed() returns deterministic integers in [0, 2^31-1]', () => {
    const a = createRng(5)
    const b = createRng(5)
    for (let i = 0; i < 100; i++) {
      const s = a.seed()
      expect(s).toBe(b.seed())
      expect(Number.isInteger(s)).toBe(true)
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThanOrEqual(2 ** 31 - 1)
    }
  })
})
