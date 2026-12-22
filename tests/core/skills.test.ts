import { describe, expect, it } from 'vitest'
import { canUseSkill, useSkill } from '../../src/core/rules/skills'
import { levelUp } from '../../src/core/rules/combat'
import { fakeRng, setup } from './helpers'

const NO_CRIT = 0.99
const charges = (s: ReturnType<typeof setup>, id: string) => s.player.skills.find((k) => k.id === id)!.charges

describe('skills', () => {
  it('melee skill multiplies attack and gets counter-attacked', () => {
    const s = setup()
    const ev = useSkill(s, 'fury_attack', fakeRng(NO_CRIT))
    expect(ev[0]).toEqual({ type: 'toast', text: 'Player use Fury Attack', log: 'skill' })
    expect(ev).toContainEqual({ type: 'damageDealt', monsterId: 'm1', amount: 30, critical: false, skill: 'fury_attack' })
    expect(s.player.damage).toBe(3)
    expect(charges(s, 'fury_attack')).toBe(2)
  })
  it('explosion (Range) receives no counter-attack', () => {
    const s = setup()
    s.player.skills.push({ id: 'explosion', charges: 5 })
    const ev = useSkill(s, 'explosion', fakeRng(NO_CRIT))
    expect(ev).toContainEqual({ type: 'damageDealt', monsterId: 'm1', amount: 20, critical: false, skill: 'explosion' })
    expect(s.player.damage).toBe(0)
    expect(charges(s, 'explosion')).toBe(4)
  })
  it('drain heals ceil(attack*drain)', () => {
    const s = setup()
    s.player.skills.push({ id: 'drain_life', charges: 5 })
    s.player.damage = 20
    const ev = useSkill(s, 'drain_life', fakeRng(NO_CRIT))
    // counter-attack +3 -> 23, heal ceil(10*0.3)=3 -> 20
    expect(ev).toContainEqual({ type: 'healed', amount: 3, skill: 'drain_life' })
    expect(s.player.damage).toBe(20)
  })
  it('heal restores ceil(maxHealth*counter), clamped at 0 damage', () => {
    const s = setup()
    s.player.damage = 5
    const ev = useSkill(s, 'heal', fakeRng(NO_CRIT))
    expect(s.player.damage).toBe(0)
    expect(ev).toContainEqual({ type: 'healed', amount: 5, skill: 'heal' })
    expect(ev).toContainEqual({ type: 'toast', text: 'Player restored 5 HP', log: 'heal' })
    expect(charges(s, 'heal')).toBe(1)
  })
  it('heal at full health does nothing and keeps the charge', () => {
    const s = setup()
    expect(canUseSkill(s, 'heal')).toBe(false)
    expect(useSkill(s, 'heal', fakeRng(0))).toEqual([])
    expect(charges(s, 'heal')).toBe(2)
  })
  it('offensive skill without a selection does nothing', () => {
    const s = setup()
    s.selection = null
    expect(canUseSkill(s, 'fury_attack')).toBe(false)
    expect(useSkill(s, 'fury_attack', fakeRng(0))).toEqual([])
    expect(charges(s, 'fury_attack')).toBe(3)
  })
  it('no charges -> []', () => {
    const s = setup()
    s.player.skills[0].charges = 0
    expect(useSkill(s, 'fury_attack', fakeRng(0))).toEqual([])
    expect(s.dungeon.monsters[0].damage).toBe(0)
  })
  it('unknown / unlearned skill -> []', () => {
    expect(useSkill(setup(), 'explosion', fakeRng(0))).toEqual([])
  })
  it('level up reloads charges', () => {
    const s = setup()
    useSkill(s, 'fury_attack', fakeRng(NO_CRIT))
    levelUp(s.player)
    expect(charges(s, 'fury_attack')).toBe(3)
  })
})
