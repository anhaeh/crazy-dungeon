import { describe, expect, it } from 'vitest'
import { attack, levelUp, monsterMaxHealth } from '../../src/core/rules/combat'
import { fakeRng, setup } from './helpers'

const NO_CRIT = 0.99
const NO_DROP = 0.5
const melee = { multiplier: 1, ranged: false }

describe('combat', () => {
  it('monsterMaxHealth = base + 10*level', () => {
    expect(monsterMaxHealth(setup().dungeon.monsters[0])).toBe(35)
  })
  it('deals 10 without crit and receives the counter-attack', () => {
    const s = setup()
    const ev = attack(s, fakeRng(NO_CRIT), melee)
    expect(s.dungeon.monsters[0].damage).toBe(10)
    expect(ev).toContainEqual({ type: 'damageDealt', monsterId: 'm1', amount: 10, critical: false }) // not a skill
    expect(s.player.damage).toBe(3)
    expect(ev).toContainEqual({ type: 'playerDamaged', amount: 3, monsterId: 'm1' })
    expect(ev.filter((e) => e.type === 'toast')).toEqual([])
  })
  it('crit doubles damage', () => {
    const s = setup()
    const ev = attack(s, fakeRng(0.1), melee)
    expect(ev).toContainEqual({ type: 'damageDealt', monsterId: 'm1', amount: 20, critical: true })
  })
  it('kill: gold, score, exp, toasts, selection cleared', () => {
    const s = setup()
    s.dungeon.monsters[0].damage = 30
    const ev = attack(s, fakeRng(NO_CRIT, NO_DROP), melee)
    expect(s.dungeon.monsters[0].alive).toBe(false)
    expect(s.selection).toBeNull()
    expect(s.player.gold).toBe(35)
    expect(s.player.score).toBe(45)
    expect(s.player.exp).toBe(1)
    expect(s.player.damage).toBe(0)
    expect(ev).toContainEqual({ type: 'monsterDied', monsterId: 'm1' })
    expect(ev).toContainEqual({ type: 'toast', text: 'Monster drop 35 gold', log: 'gold' })
    expect(ev).toContainEqual({ type: 'toast', text: 'Goblin destroyed', log: 'monsterDeath' })
    expect(ev.some((e) => e.type === 'playerDamaged')).toBe(false)
  })
  it('levels up when exp jumps past the threshold (>=)', () => {
    const s = setup()
    s.player.exp = 5
    s.dungeon.monsters[0].damage = 30
    const ev = attack(s, fakeRng(NO_CRIT, NO_DROP), melee)
    expect(s.player.level).toBe(2)
    expect(s.player.exp).toBe(0)
    expect(s.player.nextLevelExp).toBe(10)
    expect(ev).toContainEqual({ type: 'levelUp', level: 2 })
  })
  it('levelUp adds stats, heals and reloads skills with the toast', () => {
    const s = setup()
    s.player.damage = 20
    s.player.skills[0].charges = 0
    const before = { ...s.player }
    const ev = levelUp(s.player)
    expect(s.player.baseAttack).toBe(before.baseAttack + 2)
    expect(s.player.baseHealth).toBe(before.baseHealth + 20)
    expect(s.player.damage).toBe(0)
    expect(s.player.skills[0].charges).toBe(3)
    expect(ev).toContainEqual({ type: 'toast', text: 'Player level up. +2 ATK/+20 HP/+0% critical', log: 'levelUp' })
  })
  it('drops a potion on a low roll, keeps an existing item', () => {
    const s = setup()
    s.dungeon.monsters[0].damage = 30
    const ev = attack(s, fakeRng(NO_CRIT, 0.9), melee)
    expect(s.dungeon.items['3_3']).toBe('potion')
    expect(ev).toContainEqual({ type: 'itemDropped', itemId: 'potion', pos: { r: 3, c: 3 }, monsterId: 'm1' })

    const t = setup()
    t.dungeon.monsters[0].damage = 30
    t.dungeon.items['3_3'] = 'sword1'
    const ev2 = attack(t, fakeRng(NO_CRIT, 0.9), melee)
    expect(t.dungeon.items['3_3']).toBe('sword1')
    expect(ev2.some((e) => e.type === 'itemDropped')).toBe(false)
  })
  it('drop threshold is 5% from level 5', () => {
    const s = setup()
    s.player.level = 5
    s.dungeon.monsters[0].damage = 30
    attack(s, fakeRng(NO_CRIT, 0.9), melee)
    expect(s.dungeon.items['3_3']).toBeUndefined()
  })
  it('lethal counter-attack kills the player', () => {
    const s = setup()
    s.player.damage = s.player.baseHealth - 3
    const ev = attack(s, fakeRng(NO_CRIT), melee)
    expect(s.phase).toBe('dead')
    expect(ev.at(-1)).toEqual({ type: 'gameOver' })
  })
  it('killing boss_7 wins, after loot events', () => {
    const s = setup('boss_7', 'boss_7')
    s.dungeon.monsters[0].damage = 1210
    const ev = attack(s, fakeRng(NO_CRIT, NO_DROP), melee)
    expect(s.phase).toBe('won')
    expect(ev.at(-1)).toEqual({ type: 'victory' })
    expect(ev.findIndex((e) => e.type === 'monsterDied')).toBeLessThan(ev.findIndex((e) => e.type === 'victory'))
  })
  it('ranged takes no counter-attack', () => {
    const s = setup()
    expect(attack(s, fakeRng(NO_CRIT), { multiplier: 2, ranged: true }).some((e) => e.type === 'playerDamaged')).toBe(false)
    expect(s.player.damage).toBe(0)
  })
  it('does nothing without a live selected monster or when not playing', () => {
    const s = setup()
    s.selection = null
    expect(attack(s, fakeRng(0), melee)).toEqual([])
    const t = setup()
    t.phase = 'dead'
    expect(attack(t, fakeRng(0), melee)).toEqual([])
    const u = setup()
    u.selection = { kind: 'npc', id: 'm1' }
    expect(attack(u, fakeRng(0), melee)).toEqual([])
  })
})
