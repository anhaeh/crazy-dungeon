import { items } from '../../data'
import type { GameEvent, GameState } from '../types'
import { restoreLife } from './combat'

export const INVENTORY_MAX = 10

export function useItem(s: GameState, index: number): GameEvent[] {
  const id = s.player.inventory[index]
  const def = id ? items[id] : undefined
  if (!def || def.type !== 'potion') return []
  const events = restoreLife(s.player, (def as { counter?: number }).counter ?? 0)
  if (events.some((e) => e.type === 'healed')) s.player.inventory.splice(index, 1)
  return events
}

export function discardItem(s: GameState, index: number): GameEvent[] {
  const id = s.player.inventory[index]
  const def = id ? items[id] : undefined
  if (!def) return []
  if (def.type === 'life') s.player.damage = Math.max(0, s.player.damage - ((def as { counter?: number }).counter ?? 0))
  s.player.inventory.splice(index, 1)
  return [{ type: 'itemDiscarded', itemId: id }]
}

export const inventoryFull = (s: GameState): boolean => s.player.inventory.length >= INVENTORY_MAX
