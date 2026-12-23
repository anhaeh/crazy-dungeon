import { items, props } from '../../data'
import { isVillage } from '../dungeon/village'
import { stats } from '../stats'
import type { GameEvent, GameState, Rng } from '../types'
import { dropsItem } from './combat'
import { inventoryFull } from './inventory'

/** What a prop may hide in a dungeon, as often as it is repeated. */
const LOOT = ['potion', 'potion', 'potion', 'potion', 'potion', 'potion', 'potion', 'key', 'key', 'dagger'] as const
/** Village props that bear harvestable wild fruits (respawn on every visit to the village). */
export const FORAGE_PROPS = new Set(['berry_bush', 'fruit_tree'])
/** Chance of some coins when there is no item. */
const GOLD_CHANCE = 0.30
const GOLD = { min: 2, max: 10 } // the weakest monsters give 35

/** A prop can be searched once in a dungeon, or harvested once per visit if it bears fruit in the village. */
export const searchable = (s: GameState, cell: string): boolean => {
  const prop = s.dungeon.props[cell]
  if (!prop || s.searched.get(cell) === null) return false
  return isVillage(s.dungeon) ? FORAGE_PROPS.has(prop) : true
}

/** Looks for something inside the prop of a cell: fruit from village bushes/trees, or dungeon loot/coins. */
export function searchProp(s: GameState, cell: string, rng: Rng): GameEvent[] {
  if (s.phase !== 'playing' || !searchable(s, cell)) return []
  const p = s.player
  const propId = s.dungeon.props[cell]
  const name = props[s.dungeon.theme].find((d) => d.id === propId)?.name.toLowerCase() ?? 'object'
  const [r, c] = cell.split('_').map(Number)
  const fruitRoll = (): string => (propId === 'fruit_tree' ? 'forest_apple' : rng.next() < 0.7 ? 'wild_berry' : 'forest_apple')
  const itemId = s.searched.get(cell) ?? (isVillage(s.dungeon) ? fruitRoll() : (dropsItem(p, rng) ? rng.pick(LOOT) : undefined))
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
    const verb = isVillage(s.dungeon) ? 'picked' : 'found'
    return searched({ itemId }, { type: 'toast', text: `Player ${verb} ${items[itemId].name} from the ${name}`, log: 'pickup' })
  }
  if (rng.next() < GOLD_CHANCE) {
    const gold = Math.ceil(rng.int(GOLD.min, GOLD.max) * stats(p).goldMultiplier)
    p.gold += gold
    return searched({ gold }, { type: 'toast', text: `Player found ${gold} gold in the ${name}`, log: 'gold' })
  }
  return searched({}, { type: 'toast', text: `There is nothing in the ${name}` })
}
