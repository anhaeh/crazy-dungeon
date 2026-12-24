import Dungeon from 'dungeon-generator'
import { items as itemsData, monsters as monstersData, skills as skillsData } from '../../data'
import { createRng } from '../rng'
import { key } from '../types'
import type { Dungeon as DungeonState, DungeonTheme, MonsterState, NpcState, NpcType, Pos, Rng, Tile } from '../types'
import { generateBossRoom } from './boss'
import { placeProps } from './props'
import { computeWallSprites } from './walls'

export interface GenInput {
  number: number; area: number; playerLevel: number; learnedSkills: string[]; seed: number
  /** Adventure Mode: spawn only monsters native to the floor's theme. Classic leaves this false. */
  themed?: boolean
  /** Campaign Mode: the floor's theme, instead of a random one. */
  theme?: DungeonTheme
}

/** Classic floors keep the original four themes so old seeds still build the same dungeon. */
const THEMES: DungeonTheme[] = ['cave', 'crypt', 'plateau', 'inferno']
const ADVENTURE_THEMES: DungeonTheme[] = [...THEMES, 'swamp']
/** Original 9 regular monsters for Classic Mode (order kept exact for save-seed determinism). */
const CLASSIC_MONSTER_KINDS = ['goblin', 'golem', 'gorgon', 'imp', 'bat', 'leech', 'goblin_marauder', 'viper', 'black_knight']
/** All non-boss monsters (including the expanded goblin clan) available for themed Adventure Mode floors. */
const ALL_MONSTER_KINDS = Object.keys(monstersData).filter((k) => !k.startsWith('boss_'))

function createMaze(roomCount: number, seed: number, rng: Rng): { tiles: Tile[][]; start: Pos } {
  const dungeon = new Dungeon({
    seed,
    rooms: {
      initial: { min_size: [3, 3], max_size: [8, 8], max_exits: 3 },
      any: { min_size: [3, 3], max_size: [7, 7], max_exits: 3 },
    },
    max_corridor_length: 4,
    min_corridor_length: 1,
    corridor_density: 0.5,
    symmetric_rooms: false,
    interconnects: 1,
    room_count: roomCount,
  })
  dungeon.generate()
  const tiles: Tile[][] = dungeon.walls.rows.map((row) =>
    row.map((cell): Tile => {
      if (cell) return 1
      const num = rng.next()
      if (num < 0.05) return 2
      if (num < 0.1) return 3
      return 0
    }),
  )
  return { tiles, start: { r: dungeon.start_pos[1], c: dungeon.start_pos[0] } }
}

/** Remove and return a random element of `arr`. */
function take<T>(rng: Rng, arr: T[]): T {
  const v = rng.pick(arr)
  arr.splice(arr.indexOf(v), 1)
  return v
}

export function generateDungeon(i: GenInput): DungeonState {
  if (i.number % 6 === 0) return generateBossRoom(i)
  const rng = createRng(i.seed)
  const rolled = rng.pick(i.themed ? ADVENTURE_THEMES : THEMES) // rolled even when forced, so the rest of the seed stays put
  const theme = i.theme ?? rolled
  const roomCount = rng.pick([7, 9, 11, 13])
  const { tiles, start } = createMaze(roomCount, i.seed, rng)
  const wallSprites = computeWallSprites(tiles)

  const free: Pos[] = []
  tiles.forEach((row, r) => row.forEach((cell, c) => { if (cell === 0) free.push({ r, c }) }))
  const removeFree = (p: Pos) => {
    const idx = free.findIndex((f) => f.r === p.r && f.c === p.c)
    if (idx >= 0) free.splice(idx, 1)
  }
  const isFree = (p: Pos) => free.some((f) => f.r === p.r && f.c === p.c)
  removeFree(start)

  const npcs: NpcState[] = []
  const monsters: MonsterState[] = []
  const dropItems: Record<string, string> = {}
  let npcN = 0
  const addNpc = (type: NpcType, pos: Pos, extra: Partial<NpcState> = {}) =>
    npcs.push({ id: `n${npcN++}`, pos, type, ...extra })

  // Zombie: start col+1 if free, else a free 4-neighbour of the start, else any free cell
  if (i.number === 1 || (i.number - 1) % 6 === 0) {
    const candidates: Pos[] = [
      { r: start.r, c: start.c + 1 },
      { r: start.r - 1, c: start.c }, { r: start.r + 1, c: start.c }, { r: start.r, c: start.c - 1 },
    ]
    const zpos = candidates.find(isFree) ?? (free.length ? rng.pick(free) : null)
    if (zpos) {
      addNpc('zombie', zpos)
      removeFree(zpos)
    }
  }

  // Far from player, then "middle" cells (all 8 neighbours also far)
  const farFromPlayer = free.filter((p) => Math.abs(p.r - start.r) > 7 || Math.abs(p.c - start.c) > 7)
  const farKeys = new Set(farFromPlayer.map(key))
  let freeMiddle = farFromPlayer.filter((p) => {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if ((dr || dc) && !farKeys.has(key({ r: p.r + dr, c: p.c + dc }))) return false
    }
    return true
  })
  if (freeMiddle.length < 2) freeMiddle = [...farFromPlayer]

  // Portal
  const portal = take(rng, freeMiddle)
  removeFree(portal)
  tiles[portal.r][portal.c] = 'P'

  // Merchant
  if (i.number % 2 === 0) {
    const pos = take(rng, freeMiddle)
    removeFree(pos)
    const pool = Object.keys(itemsData).filter((k) => itemsData[k].type !== 'potion' && itemsData[k].type !== 'key')
    const stock = ['potion', 'bigPotion', 'key']
    for (let n = 0; n < 6; n++) stock.push(take(rng, pool))
    const skillPool = Object.keys(skillsData).filter((k) => !i.learnedSkills.includes(k))
    addNpc('merchant', pos, { items: stock, skills: skillPool.length ? [rng.pick(skillPool)] : [] })
  }

  // Other npcs
  const types: NpcType[] = ['necromancer']
  if (i.number % 2 === 0) types.push('chest')
  if (i.number % 3 === 0) types.push('viking')
  if (i.number % 5 === 0) types.push('monk')
  for (const t of types) {
    const pos = take(rng, free)
    addNpc(t, pos)
  }

  // Monsters (Adventure Mode restricts the pool to all non-boss monsters native to this floor's theme)
  const themedPool = i.themed ? ALL_MONSTER_KINDS.filter((k) => monstersData[k].habitats.includes(theme)) : CLASSIC_MONSTER_KINDS
  const available = [...(themedPool.length ? themedPool : CLASSIC_MONSTER_KINDS)]
  const kinds: string[] = []
  const count = Math.min(5, available.length)
  for (let n = 0; n < count; n++) kinds.push(take(rng, available))
  const maxLevel = i.playerLevel + (i.area === 2 ? 1 : i.area > 2 ? 2 : 0)
  for (let n = 0; n < roomCount * 3; n++) {
    const num = rng.next()
    const level = num < 0.5 ? i.playerLevel : num < 0.85 ? i.playerLevel + 1 : maxLevel
    const pos = take(rng, free)
    monsters.push({ id: `m${n}`, pos, kind: rng.pick(kinds), level, damage: 0, alive: true })
  }

  if (rng.next() > 0.85) {
    const item = rng.pick(['potion', 'armor1', 'dagger', 'key'])
    const pos = take(rng, free)
    dropItems[key(pos)] = item
  }

  const d = {
    number: i.number, seed: i.seed, bossId: null, theme, tiles, wallSprites,
    portal, playerStart: start, monsters, npcs, items: dropItems,
  }
  return { ...d, props: placeProps(d) }
}
