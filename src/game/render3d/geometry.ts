import type { WallSprite } from '../../core/types'
import type { Zone } from '../render/stars'

/** World3D units: 1 = one tile; column → x, row → z, up → y. Phaser-free so it can be unit-tested. */
const rad = (deg: number) => (deg * Math.PI) / 180

/** Camera angle below the horizon, in radians. */
export const PITCH = rad(50)
/** Vertical field of view, in degrees. */
export const FOV = 35
/** Same width as the 2D view. */
export const TILES_ACROSS = 8
/** Low enough that a wall never hides the feet of someone in the middle of the cell behind it. */
export const WALL_H = Math.min(0.6, 0.5 * Math.tan(PITCH))
/** Upright sprites look squashed from above; stretching them restores their drawn proportions. */
export const STRETCH = 1 / Math.cos(PITCH)

/** Where the camera sits, up and back from the point it looks at, to fit `TILES_ACROSS` in the width. */
export function cameraOffset(width: number, height: number): { y: number; z: number } {
  const distance = TILES_ACROSS / (2 * Math.tan(rad(FOV) / 2) * (width / height))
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

/** Atlas frame of a wall's roof: its open sides and the dots on its inner north corners. */
export const roofKey = (ws?: WallSprite) => `top${ws?.imageWall ?? ''}|${ws?.dotClass ?? ''}`

/** Outlines of the passive hint letters, as x, y values in a 1×1 box: x centred on 0, y up from the floor. */
export const LETTER_OUTLINES: Record<string, number[]> = {
  E: [-0.5, 0, 0.5, 0, 0.5, 0.22, -0.2, 0.22, -0.2, 0.39, 0.3, 0.39, 0.3, 0.61, -0.2, 0.61, -0.2, 0.78, 0.5, 0.78, 0.5, 1, -0.5, 1],
  N: [-0.5, 0, -0.22, 0, -0.22, 0.55, 0.22, 0, 0.5, 0, 0.5, 1, 0.22, 1, 0.22, 0.45, -0.22, 1, -0.5, 1],
  M: [-0.5, 0, -0.25, 0, -0.25, 0.58, 0, 0.25, 0.25, 0.58, 0.25, 0, 0.5, 0, 0.5, 1, 0.25, 1, 0, 0.65, -0.25, 1, -0.5, 1],
}
