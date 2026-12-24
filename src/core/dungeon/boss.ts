import { monsters } from '../../data'
import { createRng } from '../rng'
import type { Dungeon, DungeonTheme, Tile } from '../types'
import { placeProps } from './props'
import { computeWallSprites } from './walls'
import type { GenInput } from './generate'

const THEMES: DungeonTheme[] = ['cave', 'crypt', 'plateau', 'inferno']

export function generateBossRoom(i: GenInput): Dungeon {
  const rng = createRng(i.seed)
  const bossId = 'boss_' + i.area
  const habitats = i.themed ? (monsters[bossId]?.habitats as DungeonTheme[] | undefined) : undefined
  const rolled = rng.pick(habitats?.length ? habitats : THEMES)
  const theme = i.theme ?? rolled
  const tiles: Tile[][] = [
    [1, 1, 1, 1, 1],
    [1, 'P', 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 0, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ]
  const d: Omit<Dungeon, 'props'> = {
    number: i.number,
    seed: i.seed,
    bossId: 'boss_' + i.area,
    theme,
    tiles,
    wallSprites: computeWallSprites(tiles),
    portal: { r: 1, c: 1 },
    playerStart: { r: 6, c: 2 },
    monsters: [{ id: 'm0', pos: { r: 4, c: 2 }, kind: 'boss_' + i.area, level: 1, damage: 0, alive: true }],
    npcs: [],
    items: { '1_3': 'bigPotion' },
  }
  return { ...d, props: placeProps(d) }
}
