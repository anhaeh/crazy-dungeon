import { items as itemsData, npcs as npcsData, skills as skillsData } from '../../data'
import { createRng } from '../rng'
import { key } from '../types'
import type { Dungeon, NpcState, NpcType, Pos, Rng, Tile } from '../types'
import { computeWallSprites } from './walls'

/** Dungeon number of the village: floors start at 1. */
export const VILLAGE = 0

export interface VillageInput { learnedSkills: string[]; seed: number }

// `#` dense forest trees (village border), `.` grass, `,` / `;` wildflowers & cobbles,
// `C` cave entrance outside the village (with `A` cave_arch above it), `>` where you step out of the cave,
// `@` hero spawn in the village square, T/Q/S/M/H are the 5 human villagers,
// t/L/b/U are 1x1 voxel scenery, and 2x2 structures are stamped via `STRUCTURES` below.
const MAP = [
  '######################',
  '########t.A..t########',
  '########..C...########',
  '#########.>..#########',
  '#########....#########',
  '########L....L########',
  '##t......;..;......t##',
  '##..................##',
  '##..T............Q..##',
  '####..............####',
  '#t.......;..;.......t#',
  '#U..................b#',
  '#b.S....,....,....M..#',
  '##........@.........##',
  '######..........######',
  '###t..........,..tt###',
  '###......,..,..b...###',
  '####.H.....;.....#####',
  '######..,....,.,######',
  '######################',
]

/** Top-left (row, col) of each 2×2 voxel structure (fountain + 5 varied NPC houses). */
const STRUCTURES: readonly { name: string; r: number; c: number }[] = [
  { name: 'fountain', r: 10, c: 10 },
  { name: 'armory', r: 6, c: 3 },
  { name: 'guardhouse', r: 6, c: 17 },
  { name: 'shop', r: 10, c: 2 },
  { name: 'tower', r: 10, c: 18 },
  { name: 'herbalist', r: 15, c: 4 },
]

const VILLAGERS: Record<string, NpcType> = {
  T: 'trainer', Q: 'captain', S: 'shopkeeper', M: 'mage', H: 'healer',
}
const SCENERY: Record<string, string> = {
  A: 'cave_arch', t: 'tree', L: 'lantern', b: 'bush', U: 'supplies',
}
const TILES: Record<string, Tile> = { '#': 1, ',': 2, ';': 3, C: 'C' }

/** Remove and return a random element of `arr`. */
function take<T>(rng: Rng, arr: T[]): T {
  const v = rng.pick(arr)
  arr.splice(arr.indexOf(v), 1)
  return v
}

/** Cell right outside the cave mouth where the hero emerges when leaving floor 1. */
export const CAVE_RETURN: Pos = { r: 3, c: 10 }

/** The Adventure Mode hub: forest-bordered village with 2×2 fountain, 5 varied 2×2 houses, 5 human NPCs, and a cave outside the town. */
export function generateVillage(i: VillageInput): Dungeon {
  const rng = createRng(i.seed)
  let portal: Pos = { r: 0, c: 0 }
  let playerStart: Pos = { r: 0, c: 0 }
  const npcs: NpcState[] = []
  const props: Record<string, string> = {}

  const tiles = MAP.map((row, r) => [...row].map((ch, c): Tile => {
    const pos = { r, c }
    if (ch === 'C') portal = pos
    if (ch === '@') playerStart = pos
    const type = VILLAGERS[ch]
    if (type) npcs.push({ id: `v${npcs.length}`, pos, type })
    const prop = SCENERY[ch]
    if (prop) props[key(pos)] = prop
    return TILES[ch] ?? 0
  }))

  for (const { name, r, c } of STRUCTURES) {
    props[key({ r, c })] = `${name}_nw`
    props[key({ r, c: c + 1 })] = `${name}_ne`
    props[key({ r: r + 1, c })] = `${name}_sw`
    props[key({ r: r + 1, c: c + 1 })] = `${name}_se`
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
    portal, playerStart, monsters: [], npcs, items: {}, props,
  }
}

/** True on the village map (used by the UI to label it). */
export const isVillage = (d: Dungeon) => d.number === VILLAGE
