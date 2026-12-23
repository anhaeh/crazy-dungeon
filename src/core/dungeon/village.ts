import { items as itemsData, npcs as npcsData, skills as skillsData } from '../../data'
import { createRng } from '../rng'
import { key } from '../types'
import type { Dungeon, NpcState, NpcType, Pos, Rng, Tile } from '../types'
import { canBlock } from './props'
import { computeWallSprites } from './walls'

/** Dungeon number of the village: floors start at 1. */
export const VILLAGE = 0

export interface VillageInput { learnedSkills: string[]; seed: number }

// 26×26 expanded village:
// - Outer border (`#`): dense woodland forest with organic edges.
// - Far north outside the village (`r1..r6`): rocky woodland glade with the 3D voxel cave entrance (`C`).
// - Open central town square (`r8..r19, c7..c18`): animated 2×2 central fountain + 5 varied 2×2 houses + 5 human NPCs,
//   close together and unobstructed by trees.
// - Wide explorable outskirts wrapping around the whole town: procedurally populated on every visit with
//   respawning bushes, berry bushes, fallen logs, tree stumps, trees, and collectible wild fruits.
const MAP = [
  '##########################',
  '##########......##########',
  '##########..C...##########',
  '###########.>..###########',
  '###########....###########',
  '##########L....L##########',
  '#####................#####',
  '###....................###',
  '##..........;...........##',
  '##......................##',
  '##........T....Q........##',
  '##......................##',
  '#...........;............#',
  '#.....U..................#',
  '#.......S........M.......#',
  '#...........;@...........#',
  '#........................#',
  '##......................##',
  '##......................##',
  '##.........H............##',
  '###.........;..........###',
  '####..................####',
  '######..............######',
  '########..........########',
  '##########################',
  '##########################',
]

/** Top-left (row, col) of each 2×2 voxel structure (central animated fountain + 5 varied NPC houses). */
const STRUCTURES: readonly { name: string; r: number; c: number }[] = [
  { name: 'fountain', r: 12, c: 12 },
  { name: 'armory', r: 8, c: 9 },
  { name: 'guardhouse', r: 8, c: 15 },
  { name: 'shop', r: 12, c: 7 },
  { name: 'tower', r: 12, c: 17 },
  { name: 'herbalist', r: 17, c: 10 },
]

const VILLAGERS: Record<string, NpcType> = {
  T: 'trainer', Q: 'captain', S: 'shopkeeper', M: 'mage', H: 'healer',
}
const SCENERY: Record<string, string> = { L: 'lantern', U: 'supplies' }
const TILES: Record<string, Tile> = { '#': 1, ',': 2, ';': 3, C: 'C' }

/** Cell right outside the cave mouth where the hero emerges when leaving floor 1. */
export const CAVE_RETURN: Pos = { r: 3, c: 12 }

/** True inside the central town square (kept open and clear of random wild trees/logs). */
const inTownSquare = ({ r, c }: Pos) => r >= 7 && r <= 20 && c >= 6 && c <= 19
/** True along the northern path out to the cave entrance (kept clear for walking). */
const onCaveTrail = ({ r, c }: Pos) => r <= 7 && c >= 10 && c <= 15

const OUTSKIRT_LOW_PROPS = ['bush', 'berry_bush', 'berry_bush', 'fallen_log', 'fallen_log', 'stump'] as const
const OUTSKIRT_TREES = ['oak_tree', 'pine_tree', 'fruit_tree'] as const
const WILD_FRUITS = ['wild_berry', 'wild_berry', 'forest_apple'] as const

/** Remove and return a random element of `arr`. */
function take<T>(rng: Rng, arr: T[]): T {
  const v = rng.pick(arr)
  arr.splice(arr.indexOf(v), 1)
  return v
}

/**
 * Adventure Mode hub: open central town square with animated 2×2 fountain, 5 varied 2×2 houses & 5 human NPCs,
 * surrounded by explorable outskirts whose bushes, logs, stumps, trees and wild fruits respawn at new spots every visit,
 * plus an exterior cave entrance to the north.
 */
export function generateVillage(i: VillageInput): Dungeon {
  const rng = createRng(i.seed)
  let portal: Pos = { r: 0, c: 0 }
  let playerStart: Pos = { r: 0, c: 0 }
  const npcs: NpcState[] = []
  const props: Record<string, string> = {}
  const items: Record<string, string> = {}

  const tiles = MAP.map((row, r) => [...row].map((ch, c): Tile => {
    const pos = { r, c }
    if (ch === 'C') portal = pos
    if (ch === '@') playerStart = pos
    const type = VILLAGERS[ch]
    if (type) npcs.push({ id: `v${npcs.length}`, pos, type })
    const prop = SCENERY[ch]
    if (prop) props[key(pos)] = prop
    if (ch === '.') {
      const roll = rng.next()
      if (roll < 0.08) return 2
      if (roll < 0.13) return 3
    }
    return TILES[ch] ?? 0
  }))

  for (const { name, r, c } of STRUCTURES) {
    props[key({ r, c })] = `${name}_nw`
    props[key({ r, c: c + 1 })] = `${name}_ne`
    props[key({ r: r + 1, c })] = `${name}_sw`
    props[key({ r: r + 1, c: c + 1 })] = `${name}_se`
  }

  // Frame the exterior cave glade with a couple of tall forest trees well clear of the mouth
  props[key({ r: 1, c: 10 })] = 'pine_tree'
  props[key({ r: 1, c: 15 })] = 'oak_tree'

  // Populate the explorable outskirts with dynamic bushes, fallen logs, stumps, trees & collectible fruits
  const npcSet = new Set(npcs.map((n) => key(n.pos)))
  const walkable = (p: Pos) => {
    const t = tiles[p.r]?.[p.c]
    return t !== undefined && t !== 1 && !props[key(p)] && !npcSet.has(key(p))
  }
  const near = (a: Pos, b: Pos, d: number) => Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c)) <= d
  const outskirts: Pos[] = []
  tiles.forEach((row, r) => row.forEach((t, c) => {
    const p = { r, c }
    if (t === 1 || t === 'C' || props[key(p)] || npcSet.has(key(p))) return
    if (inTownSquare(p) || onCaveTrail(p)) return
    outskirts.push(p)
  }))

  // Shuffle outskirts cells deterministically from `seed`
  const shuffled = outskirts.map((p) => ({ p, by: rng.next() })).sort((a, b) => a.by - b.by).map((x) => x.p)
  const placed: Pos[] = []
  const propBudget = 24
  for (const p of shuffled) {
    if (placed.length >= propBudget) break
    if (near(p, portal, 2) || near(p, CAVE_RETURN, 2)) continue
    if (placed.some((q) => near(p, q, 1))) continue
    if (!canBlock(p, walkable)) continue
    // Place tall trees only near the outer forest rim (backed by `#`), and bushes/logs/stumps everywhere in outskirts
    const backedByForest = tiles[p.r - 1]?.[p.c] === 1
    const id = backedByForest && rng.next() < 0.55
      ? rng.pick(OUTSKIRT_TREES)
      : rng.pick(OUTSKIRT_LOW_PROPS)
    props[key(p)] = id
    placed.push(p)
  }

  // Scatter fresh wild berries & forest apples on walkable outskirts tiles (respawning in new spots each visit)
  const fruitSpots = shuffled.filter((p) => !props[key(p)] && !near(p, portal, 2) && !near(p, CAVE_RETURN, 1))
  const fruitCount = Math.min(7, fruitSpots.length)
  for (let n = 0; n < fruitCount; n++) {
    items[key(fruitSpots[n])] = rng.pick(WILD_FRUITS)
  }

  for (const npc of npcs) {
    if (npc.type === 'shopkeeper') {
      const pool = Object.keys(itemsData).filter((k) => itemsData[k].type !== 'potion' && itemsData[k].type !== 'key')
      npc.items = [...npcsData.shopkeeper.stock]
      for (let n = 0; n < npcsData.shopkeeper.extra && pool.length; n++) npc.items.push(take(rng, pool))
    }
    if (npc.type === 'trainer') {
      npc.skills = npcsData.trainer.pool.filter((k) => k in skillsData && !i.learnedSkills.includes(k))
    }
    if (npc.type === 'mage') {
      npc.skills = npcsData.mage.pool.filter((k) => k in skillsData && !i.learnedSkills.includes(k))
    }
  }

  return {
    number: VILLAGE, seed: i.seed, bossId: null, theme: 'village', tiles, wallSprites: computeWallSprites(tiles),
    portal, playerStart, monsters: [], npcs, items, props,
  }
}

/** True on the village map (used by the UI to label it). */
export const isVillage = (d: Dungeon) => d.number === VILLAGE
