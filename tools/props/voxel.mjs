// Tiny voxel modeller for the props: 20×20 on the floor (x right, z towards the camera), 16 layers up (y).
import { clamp, image } from '../terrains/lib.mjs'

export const SIZE = 20
export const LAYERS = 16
export const MID = 9.5

/** Marks a colour that shines by itself: it ignores the light of the scene. */
export const glow = (c) => [c[0], c[1], c[2], 200]

/** 0..1, always the same for the same voxel. */
export function grain(x, y, z, seed = 0) {
  let h = Math.imul(x * 374761393 + y * 668265263 + z * 1274126177 + seed * 974711, 0x5bd1e995)
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}

/** Painter: a shade of `pal` around `base`, with some voxels a step lighter or darker. */
export const mottle = (pal, base, seed = 0, spread = 0.2) => (x, y, z) => {
  const g = grain(x, y, z, seed)
  return pal[clamp(base + (g > 1 - spread ? 1 : g < spread ? -1 : 0), pal.length - 1)]
}

export function model(size = SIZE, layers = LAYERS) {
  const cells = new Map()
  const at = (x, y, z) => `${x},${y},${z}`
  const m = {
    cells,
    has: (x, y, z) => cells.has(at(x, y, z)),
    /** `paint`: a colour, or a function of the voxel that returns one (or nothing to leave it). */
    set(x, y, z, paint) {
      if (x < 0 || y < 0 || z < 0 || x >= size || z >= size || y >= layers) return m
      const c = typeof paint === 'function' ? paint(x, y, z) : paint
      if (c) cells.set(at(x, y, z), c)
      return m
    },
    cut: (x, y, z) => { cells.delete(at(x, y, z)); return m },
    /** Fills every voxel that passes `test`. */
    fill(test, paint) {
      for (let y = 0; y < layers; y++) for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) if (test(x, y, z)) m.set(x, y, z, paint)
      return m
    },
    /** Repaints the voxels already there. */
    tint(test, paint) {
      return m.fill((x, y, z) => m.has(x, y, z) && test(x, y, z), paint)
    },
    box: (x0, y0, z0, x1, y1, z1, paint) => m.fill((x, y, z) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1, paint),
    ball: (cx, cy, cz, rx, ry, rz, paint) => m.fill((x, y, z) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1, paint),
    /** Upright round shape; `radius` is a number or a function of the height. */
    turn: (cx, cz, y0, y1, radius, paint) => m.fill((x, y, z) => y >= y0 && y <= y1 && Math.hypot(x - cx, z - cz) <= (typeof radius === 'function' ? radius(y) : radius), paint),
    /** Rod between two points, `r0` thick at the first one and `r1` at the second. */
    rod([ax, ay, az], [bx, by, bz], r0, r1, paint) {
      const [dx, dy, dz] = [bx - ax, by - ay, bz - az], len = dx * dx + dy * dy + dz * dz
      return m.fill((x, y, z) => {
        const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / len, 1)
        return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) <= r0 + (r1 - r0) * t
      }, paint)
    },
  }
  return m
}

/** Splits a 40×40 (2×2 tile) model into four 20×20 tile models (`nw`, `ne`, `sw`, `se`). */
export function split2x2(big) {
  const parts = { nw: model(), ne: model(), sw: model(), se: model() }
  for (const [at, c] of big.cells) {
    const [x, y, z] = at.split(',').map(Number)
    const key = (z < SIZE ? 'n' : 's') + (x < SIZE ? 'w' : 'e')
    parts[key].set(x % SIZE, y, z % SIZE, c)
  }
  return parts
}

/** Image of several models: a row for each and a column per layer, from the floor up. */
export function slices(models) {
  const img = image(SIZE * LAYERS, SIZE * models.length)
  models.forEach(({ cells }, row) => {
    for (const [at, [r, g, b, a = 255]] of cells) {
      const [x, y, z] = at.split(',').map(Number)
      img.d.set([r, g, b, a], ((row * SIZE + z) * img.w + y * SIZE + x) * 4)
    }
  })
  return img
}
