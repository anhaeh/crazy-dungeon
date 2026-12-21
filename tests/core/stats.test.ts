import { describe, it, expect } from 'vitest'
import { stats } from '../../src/core/stats'
import type { PlayerState } from '../../src/core/types'
import { key } from '../../src/core/types'

const player = (over: Partial<PlayerState> = {}): PlayerState => ({
  classId: 'warrior', pos: { r: 0, c: 0 }, level: 1, exp: 0, nextLevelExp: 100,
  baseHealth: 75, baseAttack: 10, baseCritical: 5,
  damage: 0, gold: 0, score: 0, area: 1, skills: [], inventory: [],
  ...over,
})

describe('stats', () => {
  it('sums attack items', () => {
    expect(stats(player({ inventory: ['dagger', 'sword1'] })).attack).toBe(13)
  })
  it('sums life items', () => {
    expect(stats(player({ inventory: ['armor1'] })).maxHealth).toBe(85)
  })
  it('currentHealth = maxHealth - damage', () => {
    const s = stats(player({ inventory: ['armor1'], damage: 20 }))
    expect(s.currentHealth).toBe(65)
  })
  it('no items gives base values and multiplier 1', () => {
    const s = stats(player())
    expect(s).toMatchObject({ attack: 10, maxHealth: 75, critical: 5, goldMultiplier: 1, currentHealth: 75 })
  })
  it('ignores potions and keys', () => {
    const s = stats(player({ inventory: ['key', 'potion'] }))
    expect(s.attack).toBe(10)
    expect(s.maxHealth).toBe(75)
  })
  it('throws on unknown item ids', () => {
    expect(() => stats(player({ inventory: ['nope'] }))).toThrow(/nope/)
  })
  it('key formats positions', () => {
    expect(key({ r: 2, c: 3 })).toBe('2_3')
  })
})
