import { key } from '../../core/types'
import type { Dungeon, Pos } from '../../core/types'

/**
 * Which drawing each cell of a dungeon wears (no Phaser). Shared by both views, so they look alike, and
 * worked out from the seed with its own hash: the rules' `Rng` isn't touched, so saved maps don't change.
 * The frame numbers follow the sheets made by `tools/gen-terrains.mjs`.
 */

/** Columns of `walls.png`: the open sides of the wall. */
export const WALL_SUFFIXES = ['', '_e', '_es', '_esw', '_ew', '_n', '_ne', '_nes', '_nesw', '_new', '_ns', '_nsw', '_nw', '_s', '_sw', '_w']

/** How often each variant shows up; the first ones are plain, the last ones stand out. */
const WALL_WEIGHTS = [4, 4, 2, 1, 1, 1]
const FLOOR_WEIGHTS = [5, 4, 4, 1, 1, 1]
const PLAIN_WALLS = 2
export const WALL_VARIANTS = WALL_WEIGHTS.length

const FLOOR_COLS = 6
const FLOOR_ROWS = { plain: 0, foot: 1, 2: 2, 3: 3 } as const
const DRAWINGS = 3 // per row other than the plain one
const FOOT_CHANCE = 0.35 // floor right under a wall that shows what fell or grew from it

/** Large drawings: size in tiles and first column in `motifs.png`. */
const MOTIF_COLS = 10
export const MOTIFS = [{ size: 3, col: 0 }, { size: 3, col: 3 }, { size: 2, col: 6 }, { size: 2, col: 8 }] as const
const CELLS_PER_MOTIF = 60
const MOTIF_GAP = 6 // tiles between the corners of two of them

export interface FloorSkin { sheet: 'floors' | 'motifs'; frame: number }
export interface Skin {
  floors: Map<string, FloorSkin>
  walls: Map<string, number> // variant: row of `walls.png`
}

/** Every frame a floor can use, for the 3D atlas. */
export const FLOOR_SKINS: FloorSkin[] = [
  ...FLOOR_WEIGHTS.map((_w, col) => floor('plain', col)),
  ...(['foot', 2, 3] as const).flatMap((row) => Array.from({ length: DRAWINGS }, (_, col) => floor(row, col))),
  ...MOTIFS.flatMap((m) => square(m.size).map((p) => motifPart(m.col, p))),
]

function floor(row: keyof typeof FLOOR_ROWS, col: number): FloorSkin {
  return { sheet: 'floors', frame: FLOOR_ROWS[row] * FLOOR_COLS + col }
}

function motifPart(col: number, { r, c }: Pos): FloorSkin {
  return { sheet: 'motifs', frame: r * MOTIF_COLS + col + c }
}

/** Cells of a square block, from its top left corner. */
function square(size: number): Pos[] {
  return Array.from({ length: size * size }, (_, i) => ({ r: Math.floor(i / size), c: i % size }))
}

/** 0..1, always the same for the same numbers. */
function hash(...values: number[]): number {
  let h = 0x811c9dc5
  for (const v of values) {
    h = Math.imul(h ^ v, 0x01000193)
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
    h ^= h >>> 13
  }
  h = Math.imul(h ^ (h >>> 16), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function weighted(weights: readonly number[], roll: number): number {
  let left = roll * weights.reduce((a, b) => a + b)
  return Math.max(0, weights.findIndex((w) => (left -= w) < 0))
}

const enum Salt { Wall, Floor, Foot, Drawing, Spot, Order }

export function dungeonSkin(d: Dungeon): Skin {
  const skin: Skin = { floors: placeMotifs(d), walls: new Map() }
  const roll = (salt: Salt, r: number, c: number) => hash(d.seed, d.number, salt, r, c)
  const wall = (r: number, c: number) => weighted(WALL_WEIGHTS, roll(Salt.Wall, r, c))
  d.tiles.forEach((row, r) => row.forEach((tile, c) => {
    const at = key({ r, c })
    if (tile === 1) {
      const v = wall(r, c)
      const repeated = v >= PLAIN_WALLS && [[0, 1], [0, 2], [1, 0]].some(([dr, dc]) => wall(r - dr, c - dc) === v)
      skin.walls.set(at, repeated ? 0 : v)
      return
    }
    if (tile === 'P' || tile === 'C' || tile === 'U' || skin.floors.has(at)) return
    const drawing = Math.floor(roll(Salt.Drawing, r, c) * DRAWINGS)
    if (tile !== 0) skin.floors.set(at, floor(tile, drawing))
    else if (d.tiles[r - 1]?.[c] === 1 && roll(Salt.Foot, r, c) < FOOT_CHANCE) skin.floors.set(at, floor('foot', drawing))
    else skin.floors.set(at, floor('plain', weighted(FLOOR_WEIGHTS, roll(Salt.Floor, r, c))))
  }))
  return skin
}

/** Spreads the large drawings over blocks of plain floor, using all of them before repeating any. */
function placeMotifs(d: Dungeon): Map<string, FloorSkin> {
  const out = new Map<string, FloorSkin>()
  const plain = d.tiles.flatMap((row, r) => row.flatMap((tile, c) => (tile === 0 ? [{ r, c }] : [])))
  const spots = plain.sort((a, b) => hash(d.seed, d.number, Salt.Spot, a.r, a.c) - hash(d.seed, d.number, Salt.Spot, b.r, b.c))
  const order = MOTIFS.map((m, i) => ({ m, by: hash(d.seed, d.number, Salt.Order, i) })).sort((a, b) => a.by - b.by).map(({ m }) => m)
  const used: Pos[] = []
  const wanted = Math.max(MOTIFS.length, Math.round(plain.length / CELLS_PER_MOTIF))
  for (let i = 0; i < wanted; i++) {
    const { size, col } = order[i % order.length]
    const spot = spots.find((p) =>
      used.every((u) => Math.max(Math.abs(u.r - p.r), Math.abs(u.c - p.c)) >= MOTIF_GAP)
      && square(size).every(({ r, c }) => d.tiles[p.r + r]?.[p.c + c] === 0 && !d.props[key({ r: p.r + r, c: p.c + c })]))
    if (!spot) continue
    used.push(spot)
    for (const p of square(size)) out.set(key({ r: spot.r + p.r, c: spot.c + p.c }), motifPart(col, p))
  }
  return out
}
