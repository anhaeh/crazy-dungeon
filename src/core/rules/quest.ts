import { npcs } from '../../data'
import type { GameEvent, GameState, Quest } from '../types'

/** The captain's next bounty; each one completed makes the following one longer and better paid. */
export function nextQuest(done: number): Quest {
  const c = npcs.captain
  return {
    target: c.baseTarget + c.targetStep * done,
    kills: 0,
    gold: c.baseGold + c.goldStep * done,
    exp: c.baseExp + c.expStep * done,
  }
}

export const questComplete = (q: Quest) => q.kills >= q.target

/** Counts a kill toward the active quest (Adventure Mode); called by combat when a monster dies. */
export function questKill(s: GameState): GameEvent[] {
  const q = s.adventure?.quest
  if (!q || questComplete(q)) return []
  q.kills += 1
  if (questComplete(q)) return [{ type: 'toast', text: 'Quest complete! Return to the captain in the village', log: 'npc' }]
  return [{ type: 'toast', text: `Quest: ${q.kills}/${q.target} monsters slain`, log: 'npc' }]
}
