import type { ModelRef } from './voxel-models'

/** The treasure chest: a voxel model with a pulsing halo and sparkles, so it stands out as something to open. Drawn by `tools/gen-chest.mjs`. */
export const CHEST_IMAGE = 'npcs/chest'
export const CHEST_MODEL: ModelRef = { sheet: CHEST_IMAGE, row: 0 }
export const CHEST_HALO = 'npcs/chest_halo'
export const CHEST_SPARKLES = 'npcs/chest_sparkles' // the sheet and its animation
export const SPARKLES_FRAME = { frameWidth: 24, frameHeight: 30 } as const
export const SPARKLES_FRAMES = 12
export const SPARKLES_MS = 110 // per frame
/** Middle of the halo, in px south of the middle of the cell. */
export const HALO_DY = 1

const PULSE_MS = 2200

/** Alpha of the halo at a given time: it breathes slowly. */
export const haloAlpha = (time: number) => 0.8 + 0.2 * Math.sin((time / PULSE_MS) * Math.PI * 2)
