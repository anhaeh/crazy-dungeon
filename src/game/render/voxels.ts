/**
 * Props are voxel models stored as horizontal slices (see `tools/gen-props.mjs`). No Phaser here: this
 * reads the slices and turns them into a mesh for the 3D view and into flat pixels for the 2D one.
 */

export const VOXELS = 20 // per side of the cell
export const LAYERS = 16
/** The sprite of the 2D view: the cell plus what rises over the one behind. */
export const FLAT_H = VOXELS + LAYERS

/** RGBA pixels, like `ImageData`. */
export interface Pixels { width: number; height: number; data: ArrayLike<number> }
export interface Voxel { color: number; glow: boolean }
/** x: right, y: up, z: towards the camera. */
export type VoxelModel = (x: number, y: number, z: number) => Voxel | null

/** The model in a row of the sheet. */
export function readModel(sheet: Pixels, row: number): VoxelModel {
  const cells: (Voxel | null)[] = []
  for (let y = 0; y < LAYERS; y++) for (let z = 0; z < VOXELS; z++) for (let x = 0; x < VOXELS; x++) {
    const i = ((row * VOXELS + z) * sheet.width + y * VOXELS + x) * 4
    const [r, g, b, a] = [sheet.data[i], sheet.data[i + 1], sheet.data[i + 2], sheet.data[i + 3]]
    cells.push(a ? { color: (r << 16) | (g << 8) | b, glow: a < 255 } : null)
  }
  const inside = (v: number, max: number) => v >= 0 && v < max
  return (x, y, z) => (inside(x, VOXELS) && inside(y, LAYERS) && inside(z, VOXELS) ? cells[(y * VOXELS + z) * VOXELS + x] : null)
}

export interface VoxelMesh { vertices: number[]; normals: number[]; colors: number[]; indices: number[] }

/** Each side of a voxel: the axis it faces and the two it spans, ordered so the front winds counter-clockwise. */
const SIDES = [
  { axis: 0, dir: 1, u: 1, v: 2 }, { axis: 0, dir: -1, u: 2, v: 1 },
  { axis: 1, dir: 1, u: 2, v: 0 }, // nothing sees the bottom
  { axis: 2, dir: 1, u: 0, v: 1 }, { axis: 2, dir: -1, u: 1, v: 0 },
] as const
const SPAN = [VOXELS, LAYERS, VOXELS]

/**
 * Mesh of the outer sides of the voxels that glow, or of those that don't. It stands on y = 0, centred on
 * its cell of 1×1, with layers `layer` high. Neighbouring sides of one colour are merged.
 */
export function buildMesh(model: VoxelModel, glow: boolean, layer: number): VoxelMesh {
  const mesh: VoxelMesh = { vertices: [], normals: [], colors: [], indices: [] }
  const unit = [1 / VOXELS, layer, 1 / VOXELS]
  const origin = [-0.5, 0, -0.5]
  for (const { axis, dir, u, v } of SIDES) {
    for (let d = 0; d < SPAN[axis]; d++) {
      const colorAt = (i: number, j: number): number => {
        const p = [0, 0, 0]
        p[axis] = d; p[u] = i; p[v] = j
        const voxel = model(p[0], p[1], p[2])
        if (!voxel || voxel.glow !== glow) return -1
        p[axis] += dir
        return model(p[0], p[1], p[2]) ? -1 : voxel.color
      }
      const [nu, nv] = [SPAN[u], SPAN[v]]
      const grid = Array.from({ length: nu * nv }, (_, k) => colorAt(k % nu, Math.floor(k / nu)))
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const color = grid[j * nu + i]
        if (color < 0) continue
        let w = 1
        while (i + w < nu && grid[j * nu + i + w] === color) w++
        let h = 1
        while (j + h < nv && Array.from({ length: w }, (_, k) => grid[(j + h) * nu + i + k]).every((c) => c === color)) h++
        for (let b = 0; b < h; b++) grid.fill(-1, (j + b) * nu + i, (j + b) * nu + i + w)
        const first = mesh.vertices.length / 3
        for (const [a, b] of [[i, j], [i + w, j], [i + w, j + h], [i, j + h]]) {
          const p = [0, 0, 0]
          p[axis] = d + (dir > 0 ? 1 : 0); p[u] = a; p[v] = b
          mesh.vertices.push(...p.map((q, k) => origin[k] + q * unit[k]))
          mesh.normals.push(...[0, 1, 2].map((k) => (k === axis ? dir : 0)))
          mesh.colors.push(color)
        }
        mesh.indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
      }
    }
  }
  return mesh
}

const FRONT_SHADE = 0.68 // sides facing the camera, against the tops
const EDGE_SHADE = 0.88 // tops next to something higher

/** RGBA pixels, `VOXELS` × `FLAT_H`, of the model seen like the 2D walls: tops and fronts, a pixel per layer. */
export function flatten(model: VoxelModel): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(VOXELS * FLAT_H * 4)
  for (let z = 0; z < VOXELS; z++) for (let y = 0; y < LAYERS; y++) for (let x = 0; x < VOXELS; x++) {
    const voxel = model(x, y, z)
    if (!voxel) continue
    const top = !model(x, y + 1, z)
    const shade = voxel.glow ? 1 : !top ? FRONT_SHADE : model(x - 1, y + 1, z) || model(x, y + 1, z - 1) ? EDGE_SHADE : 1
    const i = ((LAYERS - 1 + z - y) * VOXELS + x) * 4
    out[i] = (voxel.color >> 16) * shade
    out[i + 1] = ((voxel.color >> 8) & 255) * shade
    out[i + 2] = (voxel.color & 255) * shade
    out[i + 3] = 255
  }
  return out
}
