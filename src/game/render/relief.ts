import { key } from '../../core/types'
import type { GameState, Pos, Tile } from '../../core/types'
import { TILE } from '../zoom'

/** Fake 2.5D rules (no Phaser): how walls are raised, sorted and faded, and which floor is shaded. */

/** How many px walls rise above their tile, over the cell to the north. */
export const WALL_H = 6
/** Source row where the roof (with its drawn rim) ends and the front begins in south-facing wall tiles. */
export const FRONT_ROW = 12

export const DEPTH = { fog: 0, map: 1, shadow: 3, select: 4, entity: 10, marker: 11 } as const

/** Later rows draw over earlier ones so tall sprites and raised walls overlap correctly. */
export const rowDepth = (r: number) => DEPTH.entity + r / 1000
/** Under everything standing in its own row, over everything in the row behind. */
export const wallDepth = (r: number) => rowDepth(r) - 0.0003

/** A horizontal slice of the wall image: source rows `srcY..srcY+srcH`, with the image shifted by `dy`. */
export interface WallPiece { dy: number; srcY: number; srcH: number; cap: boolean }

/**
 * Slices that draw a wall `WALL_H` px taller. The front of a south-facing wall keeps its base in place
 * and repeats `WALL_H` rows to grow. `cap` is the strip that overlaps the cell to the north.
 */
export function wallPieces(southFace: boolean): WallPiece[] {
  const cap = { dy: -WALL_H, srcY: 0, srcH: WALL_H, cap: true }
  if (!southFace) return [cap, { dy: -WALL_H, srcY: WALL_H, srcH: TILE - WALL_H, cap: false }]
  return [
    cap,
    { dy: -WALL_H, srcY: WALL_H, srcH: FRONT_ROW, cap: false },
    { dy: 0, srcY: FRONT_ROW, srcH: TILE - FRONT_ROW, cap: false },
  ]
}

/** Pixel height of the raised front: the original face plus the rows repeated to grow. */
export const FACE_H = TILE - FRONT_ROW + WALL_H

/** Slices of a south-facing tile that make the raised front, top to bottom: repeated rows, then the whole face. */
export function raisedFacePieces(): { srcY: number; srcH: number }[] {
  return [
    { srcY: FRONT_ROW, srcH: WALL_H },
    { srcY: FRONT_ROW, srcH: TILE - FRONT_ROW },
  ]
}

/** True when the cell is outside the map or still covered by fog. */
export function isFogged(s: GameState, p: Pos): boolean {
  const row = s.dungeon.tiles[p.r]
  if (!row || row[p.c] === undefined) return true
  return s.fogEnabled && !s.discovered.has(key(p))
}

/** Steps from a cell to the nearest undiscovered one, up to `max`. Beyond the map there is nothing to discover. */
export function fogDistance(s: GameState, p: Pos, max: number): number {
  if (!s.fogEnabled) return max
  let best = max
  for (let dr = 1 - max; dr < max; dr++) for (let dc = 1 - max; dc < max; dc++) {
    const steps = Math.abs(dr) + Math.abs(dc)
    const at = { r: p.r + dr, c: p.c + dc }
    if (steps < best && s.dungeon.tiles[at.r]?.[at.c] !== undefined && isFogged(s, at)) best = steps
  }
  return best
}

/** Keys of the walls whose cap would hide something visible in the cell to the north. */
export function coveringWalls(s: GameState): Set<string> {
  const d = s.dungeon
  const occupied: Pos[] = [
    s.player.pos,
    ...d.monsters.filter((m) => m.alive).map((m) => m.pos),
    ...d.npcs.map((n) => n.pos),
    ...Object.keys(d.items).map((k) => { const [r, c] = k.split('_').map(Number); return { r, c } }),
  ]
  const out = new Set<string>()
  for (const p of occupied) {
    if (d.tiles[p.r + 1]?.[p.c] === 1 && !isFogged(s, p)) out.add(key({ r: p.r + 1, c: p.c }))
  }
  return out
}

/** Which sides of a floor cell have a wall that casts a contact shadow (light comes from the north-west). */
export function floorShadows(tiles: Tile[][], p: Pos): { north: boolean; west: boolean } {
  return { north: tiles[p.r - 1]?.[p.c] === 1, west: tiles[p.r]?.[p.c - 1] === 1 }
}

/** A shadow shows only once both its floor and its wall are discovered, so it never hints at a hidden wall. */
export const shadowVisible = (s: GameState, floor: Pos, wall: Pos) => !isFogged(s, floor) && !isFogged(s, wall)
