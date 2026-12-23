import { key } from '../../core/types'
import type { Pos, Tile, WallSprite } from '../../core/types'
import { WALL_H as RELIEF_WALL_H } from '../render/relief'
import type { Zone } from '../render/stars'
import { TILE, tilesAcross } from '../zoom'

/** World3D units: 1 = one tile; column → x, row → z, up → y. Phaser-free so it can be unit-tested. */
const rad = (deg: number) => (deg * Math.PI) / 180

/** Camera angle below the horizon, in radians. */
export const PITCH = rad(50)
/** Vertical field of view, in degrees. */
export const FOV = 35
/** In the wall art, rows from here down are the south face. */
export const FACE_ROW = 12
/** Upright sprites look squashed from above; stretching them restores their drawn proportions. */
export const STRETCH = 1 / Math.cos(PITCH)
/** World height of one upright pixel on screen, shared by sprites, voxel props and walls. */
export const PX_H = STRETCH / TILE
/** Matches the 2D raised wall's front face (base face + relief lift) so walls keep the same proportion to NPCs. */
export const WALL_H = (TILE - FACE_ROW + RELIEF_WALL_H) * PX_H

/** Where the camera sits, up and back from the point it looks at, to fit as many tiles in the width as the 2D view. */
export function cameraOffset(width: number, height: number): { y: number; z: number } {
  const distance = tilesAcross() / (2 * Math.tan(rad(FOV) / 2) * (width / height))
  return { y: distance * Math.sin(PITCH), z: distance * Math.cos(PITCH) }
}

const FOG_START = 1.08 // times the distance to the hero, whose surroundings stay clear
const FOG_AT_TOP = 0.6 // how dark the floor at the top edge of the screen is; 1 would hide it

/** Distances from the camera where the darkness starts and where it would be complete, past the top of the screen. */
export function fogRange(width: number, height: number): { near: number; far: number } {
  const cam = cameraOffset(width, height)
  const near = Math.hypot(cam.y, cam.z) * FOG_START
  const top = cam.y / Math.sin(PITCH - rad(FOV) / 2)
  return { near, far: near + (top - near) / FOG_AT_TOP }
}

/** How far south to move something raised by `y` so the camera sees it over the floor of its own cell. */
export const inLineWithFloor = (y: number) => y / Math.tan(PITCH)

/** The stars of the fog float halfway between the floor and the top of the walls. */
export const STAR_Y = WALL_H / 2
const STAR_MARGIN = 2 // more than a tile: the camera is still a step behind when the stars move

/** The part of the layer of stars that the camera sees while it looks at `x, z`, and a bit more. */
export function starZone(x: number, z: number, width: number, height: number): Zone {
  const cam = cameraOffset(width, height)
  const half = Math.tan(rad(FOV) / 2)
  // How far a ray through the top (1) or bottom (-1) edge of the screen goes to reach the stars, and where in z.
  const reach = (edge: number) => cam.y / (Math.sin(PITCH) - edge * half * Math.cos(PITCH))
  const hit = (edge: number) => cam.z - reach(edge) * (Math.cos(PITCH) + edge * half * Math.sin(PITCH))
  const north = hit(1) - STAR_MARGIN
  const south = hit(-1) + STAR_MARGIN
  const side = reach(1) * half * (width / height) + STAR_MARGIN
  return { x, z: z + (north + south) / 2, w: 2 * side, d: south - north }
}

/** Which upright faces of a wall the camera could see. There are none between two walls: the block is solid. */
export function wallFaces(tiles: Tile[][], { r, c }: Pos): { right: boolean; left: boolean; front: boolean } {
  return { right: tiles[r]?.[c + 1] !== 1, left: tiles[r]?.[c - 1] !== 1, front: tiles[r + 1]?.[c] !== 1 }
}

/** Atlas frame of a wall's roof: its open sides and the dots on its inner north corners. */
export const roofKey = (ws?: WallSprite) => `top${ws?.imageWall ?? ''}|${ws?.dotClass ?? ''}`

const CUTOUT_MIN_ALPHA = 0.15
const CUTOUT_RADIUS = 2.6 // ~4×4 block window south of the hero, fading smoothly back to solid
const CUTOUT_CURVE = 1.5

/**
 * Target opacity for walls south of the hero when a wall directly covers them, grading from
 * nearly clear right over the hero to solid past the cutout radius. Empty when the hero is in the open.
 */
export function wallCutout(tiles: Tile[][], hero: Pos): Map<string, number> {
  const out = new Map<string, number>()
  if (tiles[hero.r + 1]?.[hero.c] !== 1) return out
  const span = Math.ceil(CUTOUT_RADIUS) - 1
  for (let dr = 0; dr <= span; dr++) for (let dc = -span; dc <= span; dc++) {
    const r = hero.r + 1 + dr
    const c = hero.c + dc
    if (tiles[r]?.[c] !== 1) continue
    const d = Math.hypot(dr, dc)
    if (d >= CUTOUT_RADIUS) continue
    const alpha = CUTOUT_MIN_ALPHA + (1 - CUTOUT_MIN_ALPHA) * (d / CUTOUT_RADIUS) ** CUTOUT_CURVE
    out.set(key({ r, c }), alpha)
  }
  return out
}
