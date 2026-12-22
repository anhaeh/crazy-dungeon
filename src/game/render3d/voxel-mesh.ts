import * as Phaser from 'phaser'
import { modelKey, voxelModel } from '../render/voxel-models'
import type { ModelRef } from '../render/voxel-models'
import { buildMesh } from '../render/voxels'
import { FACE_ROW, WALL_H } from './geometry'
import { TILE } from '../zoom'

const LAYER_H = WALL_H / (TILE - FACE_ROW) // models are as tall per pixel as the walls

const built = new WeakMap<Phaser.GameObjects.World3D, Map<string, string[]>>() // model -> its geometries, which outlive each dungeon

/** Stands a voxel model on a cell: its lit part and, if it has any, the one that glows. */
export function addVoxels(world: Phaser.GameObjects.World3D, textures: Phaser.Textures.TextureManager, ref: ModelRef, x: number, z: number): Phaser.GameObjects.Mesh3D[] {
  const name = modelKey(ref)
  const glowing = `${name}:glow`
  let models = built.get(world)
  if (!models) built.set(world, models = new Map())
  let parts = models.get(name)
  if (!parts) {
    const model = voxelModel(textures, ref)
    parts = [name, glowing].filter((part) => {
      const { vertices, normals, colors, indices } = buildMesh(model, part === glowing, LAYER_H)
      if (indices.length) world.createGeometry(part, vertices, undefined, indices, normals, colors)
      return indices.length > 0
    })
    models.set(name, parts)
  }
  return parts.map((part) => world.addMesh(x, 0, z, part).setLighting(part !== glowing))
}
