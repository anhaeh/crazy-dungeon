import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { props } from '../../src/data'
import { buildMesh, FLAT_H, flatten, LAYERS, readModel, VOXELS } from '../../src/game/render/voxels'

/** A sheet with a single prop made of `[x, y, z, alpha]` voxels of one colour. */
function sheet(...voxels: [number, number, number, number?][]) {
  const width = VOXELS * LAYERS
  const data = new Uint8Array(width * VOXELS * 4)
  for (const [x, y, z, a = 255] of voxels) data.set([200, 100, 50, a], (z * width + y * VOXELS + x) * 4)
  return readModel({ width, height: VOXELS, data }, 0)
}

describe('voxels', () => {
  it('reads each slice as a layer', () => {
    const model = sheet([3, 2, 5], [4, 2, 5, 200])
    expect(model(3, 2, 5)).toEqual({ color: 0xc86432, glow: false })
    expect(model(4, 2, 5)).toEqual({ color: 0xc86432, glow: true })
    expect(model(3, 1, 5)).toBeNull()
    expect(model(-1, 0, 0)).toBeNull()
  })

  it('meshes the visible sides, facing outwards', () => {
    const mesh = buildMesh(sheet([0, 0, 0]), false, 0.1)
    expect(mesh.indices).toHaveLength(5 * 6) // all but the bottom
    const at = (i: number) => mesh.vertices.slice(i * 3, i * 3 + 3)
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const [a, b, c] = mesh.indices.slice(i, i + 3).map(at)
      const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k])
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      const n = mesh.normals.slice(mesh.indices[i] * 3, mesh.indices[i] * 3 + 3)
      expect(cross.reduce((sum, q, k) => sum + q * n[k], 0)).toBeGreaterThan(0)
    }
  })

  it('merges neighbours of one colour and keeps what glows apart', () => {
    expect(buildMesh(sheet([0, 0, 0], [1, 0, 0]), false, 0.1).indices).toHaveLength(5 * 6)
    expect(buildMesh(sheet([0, 0, 0]), true, 0.1).indices).toHaveLength(0)
    expect(buildMesh(sheet([0, 0, 0, 200]), true, 0.1).indices).toHaveLength(5 * 6)
  })

  it('flattens tops brighter than fronts', () => {
    const flat = flatten(sheet([2, 0, 4], [2, 1, 4]))
    const red = (y: number) => flat[(y * VOXELS + 2) * 4]
    expect(red(LAYERS - 1 + 4 - 1)).toBe(200)
    expect(red(LAYERS - 1 + 4)).toBeLessThan(200)
    expect(flat).toHaveLength(VOXELS * FLAT_H * 4)
  })

  it.each(Object.keys(props) as (keyof typeof props)[])('has a row of slices per %s prop', (theme) => {
    const png = readFileSync(`public/assets/terrains/${theme}/props.png`)
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([VOXELS * LAYERS, VOXELS * props[theme].length])
  })
})
