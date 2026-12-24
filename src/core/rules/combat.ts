import { heroes, monsters, skills } from '../../data'
import { stats } from '../stats'
import { key } from '../types'
import type { GameEvent, GameState, MonsterState, PlayerState, Rng } from '../types'
import { campaignKill } from './campaign'
import { questKill } from './quest'

/** Experience the player gains per monster killed, whatever its kind or level. */
export const MONSTER_EXP = 1

export function monsterMaxHealth(m: MonsterState): number {
  return monsters[m.kind].health + 10 * m.level
}

/** Damage the monster deals back on each melee hit it survives. */
export function monsterAttack(m: MonsterState): number {
  return monsters[m.kind].attack + m.level
}

/** Gold the monster drops when killed, including the player's gold items. */
export function monsterGold(m: MonsterState, p: PlayerState): number {
  return Math.ceil(monsters[m.kind].gold * stats(p).goldMultiplier)
}

/** Rolls whether the player finds an item, in a dead monster or in the scenery. */
export const dropsItem = (p: PlayerState, rng: Rng): boolean => rng.next() > (p.level < 5 ? 0.85 : 0.95)

export function levelUp(p: PlayerState): GameEvent[] {
  const inc = heroes[p.classId].incrementalStats
  p.baseAttack += inc.attack
  p.baseHealth += inc.health
  p.baseCritical += inc.critical
  p.level += 1
  p.exp = 0
  p.damage = 0
  p.nextLevelExp = 5 * p.level
  for (const slot of p.skills) slot.charges = skills[slot.id].points
  return [
    { type: 'levelUp', level: p.level },
    { type: 'toast', text: `Player level up. +${inc.attack} ATK/+${inc.health} HP/+${inc.critical * 100}% critical`, log: 'levelUp' },
  ]
}

/** Restores up to `n` HP. Emits `healed` with the amount actually restored. */
export function restoreLife(p: PlayerState, n: number, skill?: string): GameEvent[] {
  if (p.damage <= 0) return [{ type: 'toast', text: 'Player has full health' }]
  const amount = Math.min(n, p.damage)
  p.damage -= amount
  return [
    { type: 'healed', amount, skill },
    { type: 'toast', text: `Player restored ${amount} HP`, log: 'heal' },
  ]
}

export function attack(s: GameState, rng: Rng, o: { multiplier: number; ranged: boolean; skill?: string }): GameEvent[] {
  if (s.phase !== 'playing' || s.selection?.kind !== 'monster') return []
  const id = s.selection.id
  const monster = s.dungeon.monsters.find((m) => m.id === id)
  if (!monster || !monster.alive) return []
  const def = monsters[monster.kind]
  const p = s.player
  const st = stats(p)
  const events: GameEvent[] = []

  let amount = Math.ceil(st.attack * o.multiplier)
  const critical = rng.next() <= st.critical
  if (critical) amount *= 2
  monster.damage += amount
  events.push({ type: 'damageDealt', monsterId: monster.id, amount, critical, skill: o.skill })

  if (monster.damage >= monsterMaxHealth(monster)) {
    monster.alive = false
    s.selection = null
    const gold = monsterGold(monster, p)
    p.gold += gold
    p.score += def.gold + monster.level * 10
    events.push(
      { type: 'monsterDied', monsterId: monster.id },
      { type: 'toast', text: `Monster drop ${gold} gold`, log: 'gold' },
      { type: 'toast', text: `${def.name} destroyed`, log: 'monsterDeath' },
    )
    p.exp += MONSTER_EXP
    if (p.exp >= p.nextLevelExp) events.push(...levelUp(p))
    events.push(...questKill(s), ...campaignKill(s))
    const k = key(monster.pos)
    if (dropsItem(p, rng) && !(k in s.dungeon.items)) {
      s.dungeon.items[k] = 'potion'
      events.push({ type: 'itemDropped', itemId: 'potion', pos: { ...monster.pos }, monsterId: monster.id })
    }
    if (s.dungeon.bossId === 'boss_7' && s.mode !== 'campaign') {
      s.phase = 'won'
      events.push({ type: 'victory' })
    }
  } else if (!o.ranged) {
    const dmg = monsterAttack(monster)
    p.damage += dmg
    events.push({ type: 'playerDamaged', amount: dmg, monsterId: monster.id })
    if (p.damage >= st.maxHealth) {
      s.phase = 'dead'
      events.push({ type: 'gameOver' })
    }
  }
  return events
}

