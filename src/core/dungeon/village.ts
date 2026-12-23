import { items as itemsData, npcs as npcsData, skills as skillsData } from '../../data'
import { createRng } from '../rng'
import { key } from '../types'
import type { Dungeon, NpcState, NpcType, Pos, Rng, Tile } from '../types'
import { computeWallSprites } from './walls'

/** Dungeon number of the village: floors start at 1. */
export const VILLAGE = 0

export interface VillageInput { learnedSkills: string[]; seed: number }

// `#` dense forest trees (village border), `.` grass, `,` / `;` wildflowers & cobbles, `P` portal into the dungeon,
// `@` where the hero arrives, T/S/H/C are the human villagers, K/t/L/W/b/U are decorative voxel scenery.
const MAP = [
  '###############',
  '######.P.######',
  '####.L...L.####',
  '##tK.......Kt##',
  '##.T..;.,..S.##',
  '#b...........U#',
  '#....,.....,.##',
  '##.....W.....##',
  '####....,..####',
  '##tK.......Kt##',
  '##.H.......C.##',
  '###b.,...,..###',
  '####...@...####',
  '###############',
]
const VILLAGERS: Record<string, NpcType> = { T: 'trainer', S: 'shopkeeper', H: 'healer', C: 'captain' }
const SCENERY: Record<string, string> = { K: 'cottage', t: 'tree', L: 'lantern', W: 'well', b: 'bush', U: 'supplies' }
const TILES: Record<string, Tile> = { '#': 1, ',': 2, ';': 3, P: 'P' }

/** Remove and return a random element of `arr`. */
function take<T>(rng: Rng, arr: T[]): T {
  const v = rng.pick(arr)
  arr.splice(arr.indexOf(v), 1)
  return v
}

/** The Adventure Mode hub: a forest clearing with cottages, villagers and a portal down; shop/trainer stock come from `seed`. */
export function generateVillage(i: VillageInput): Dungeon {
  const rng = createRng(i.seed)
  let portal: Pos = { r: 0, c: 0 }
  let playerStart: Pos = { r: 0, c: 0 }
  const npcs: NpcState[] = []
  const props: Record<string, string> = {}
  const tiles = MAP.map((row, r) => [...row].map((ch, c): Tile => {
    const pos = { r, c }
    if (ch === 'P') portal = pos
    if (ch === '@') playerStart = pos
    const type = VILLAGERS[ch]
    if (type) npcs.push({ id: `v${npcs.length}`, pos, type })
    const prop = SCENERY[ch]
    if (prop) props[key(pos)] = prop
    return TILES[ch] ?? 0
  }))

  for (const npc of npcs) {
    if (npc.type === 'shopkeeper') {
      const pool = Object.keys(itemsData).filter((k) => itemsData[k].type !== 'potion' && itemsData[k].type !== 'key')
      npc.items = [...npcsData.shopkeeper.stock]
      for (let n = 0; n < npcsData.shopkeeper.extra && pool.length; n++) npc.items.push(take(rng, pool))
    }
    if (npc.type === 'trainer') {
      const pool = Object.keys(skillsData).filter((k) => !i.learnedSkills.includes(k))
      npc.skills = []
      for (let n = 0; n < npcsData.trainer.skills && pool.length; n++) npc.skills.push(take(rng, pool))
    }
  }

  return {
    number: VILLAGE, seed: i.seed, bossId: null, theme: 'village', tiles, wallSprites: computeWallSprites(tiles),
    portal, playerStart, monsters: [], npcs, items: {}, props,
  }
}

/** True on the village map (used by the UI to label it). */
export const isVillage = (d: Dungeon) => d.number === VILLAGE
