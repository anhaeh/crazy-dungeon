import { items, props } from '../../data'
import { isVillage } from '../dungeon/village'
import { stats } from '../stats'
import type { GameEvent, GameState, Rng } from '../types'
import { dropsItem } from './combat'
import { inventoryFull } from './inventory'

/** What a prop may hide, as often as it is repeated. */
const LOOT = ['potion', 'potion', 'potion', 'potion', 'potion', 'potion', 'potion', 'key', 'key', 'dagger'] as const
/** Chance of some coins when there is no item. */
const GOLD_CHANCE = 0.30
const GOLD = { min: 2, max: 10 } // the weakest monsters give 35

/** A prop can be searched once in a dungeon (village scenery is decorative); what doesn't fit waits inside. */
export const searchable = (s: GameState, cell: string): boolean => !isVillage(s.dungeon) && cell in s.dungeon.props && s.searched.get(cell) !== null

/** Looks for something inside the prop of a cell: an item as often as a monster drops one, a few coins or nothing. */
export function searchProp(s: GameState, cell: string, rng: Rng): GameEvent[] {
  if (s.phase !== 'playing' || !searchable(s, cell)) return []
  const p = s.player
  const name = props[s.dungeon.theme].find((d) => d.id === s.dungeon.props[cell])?.name.toLowerCase() ?? 'object'
  const [r, c] = cell.split('_').map(Number)
  const itemId = s.searched.get(cell) ?? (dropsItem(p, rng) ? rng.pick(LOOT) : undefined)
  if (itemId && inventoryFull(s)) {
    s.searched.set(cell, itemId)
    return [{ type: 'toast', text: `There is a ${items[itemId].name} in the ${name}, but your inventory is full` }]
  }

  s.searched.set(cell, null)
  s.selection = null
  const searched = (found: { itemId?: string; gold?: number }, toast: GameEvent): GameEvent[] =>
    [{ type: 'selected', selection: null }, { type: 'propSearched', pos: { r, c }, ...found }, toast]
  if (itemId) {
    p.inventory.push(itemId)
    return searched({ itemId }, { type: 'toast', text: `Player found a ${items[itemId].name} in the ${name}`, log: 'pickup' })
  }
  if (rng.next() < GOLD_CHANCE) {
    const gold = Math.ceil(rng.int(GOLD.min, GOLD.max) * stats(p).goldMultiplier)
    p.gold += gold
    return searched({ gold }, { type: 'toast', text: `Player found ${gold} gold in the ${name}`, log: 'gold' })
  }
  return searched({}, { type: 'toast', text: `There is nothing in the ${name}` })
}
