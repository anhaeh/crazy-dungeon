import { skills } from '../../data'
import { stats } from '../stats'
import type { GameEvent, GameState, Rng } from '../types'
import { attack, restoreLife } from './combat'

function hasLiveTarget(s: GameState): boolean {
  const sel = s.selection
  return sel?.kind === 'monster' && !!s.dungeon.monsters.find((m) => m.id === sel.id)?.alive
}

export function canUseSkill(s: GameState, skillId: string): boolean {
  if (s.phase !== 'playing') return false
  const slot = s.player.skills.find((k) => k.id === skillId)
  const def = skills[skillId]
  if (!slot || !def || slot.charges <= 0) return false
  if (def.type === 'Healing') return s.player.damage > 0
  return hasLiveTarget(s)
}

export function useSkill(s: GameState, skillId: string, rng: Rng): GameEvent[] {
  if (!canUseSkill(s, skillId)) return []
  const slot = s.player.skills.find((k) => k.id === skillId)!
  const def = skills[skillId]
  slot.charges -= 1
  const events: GameEvent[] = [{ type: 'toast', text: `Player use ${def.name}`, log: 'skill' }]
  const st = stats(s.player)
  switch (def.type) {
    case 'Melee':
      events.push(...attack(s, rng, { multiplier: def.counter, ranged: false, skill: skillId }))
      break
    case 'Range':
      events.push(...attack(s, rng, { multiplier: def.counter, ranged: true, skill: skillId }))
      break
    case 'Drain': {
      events.push(...attack(s, rng, { multiplier: def.counter, ranged: false, skill: skillId }))
      const drain = (def as { drain?: number }).drain ?? 0
      if (s.phase !== 'dead' && s.player.damage > 0) events.push(...restoreLife(s.player, Math.ceil(stats(s.player).attack * drain), skillId))
      break
    }
    case 'Healing':
      events.push(...restoreLife(s.player, Math.ceil(st.maxHealth * def.counter), skillId))
      break
  }
  return events
}
