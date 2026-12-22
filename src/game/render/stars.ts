/** Where the stars of the fog go (no Phaser). */

/** A rectangle of sky by its centre and size: x across, z down the map. */
export interface Zone { x: number; z: number; w: number; d: number }

/** Brings `v` into the `size` long stretch around `center`, as if both ends were joined. */
export function wrap(v: number, center: number, size: number): number {
  const start = center - size / 2
  return start + ((((v - start) % size) + size) % size)
}
