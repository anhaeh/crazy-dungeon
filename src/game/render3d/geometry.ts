import type { WallSprite } from '../../core/types'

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

/** How far south to move something raised by `y` so the camera sees it over the floor of its own cell. */
export const inLineWithFloor = (y: number) => y / Math.tan(PITCH)

/** Atlas frame of a wall's roof: its open sides and the dots on its inner north corners. */
export const roofKey = (ws?: WallSprite) => `top${ws?.imageWall ?? ''}|${ws?.dotClass ?? ''}`
