import { describe, expect, it } from 'vitest'
import { heroes, monsters, skills } from '../../src/data'

describe('game data', () => {
  it('has the four heroes in order', () => {
    expect(Object.keys(heroes)).toEqual(['paladin', 'wizard', 'priest', 'archer'])
  })
  it('has the final boss', () => {
    expect(monsters.boss_7.name).toBe('Queen Gorgon')
  })
  it('has numeric skill prices', () => {
    for (const s of Object.values(skills)) expect(typeof s.price).toBe('number')
  })
})
