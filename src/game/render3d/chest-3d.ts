import * as Phaser from 'phaser'
import type { Pos } from '../../core/types'
import { CHEST_HALO, CHEST_MODEL, CHEST_SPARKLES, HALO_DY, haloAlpha } from '../render/chest'
import { TILE } from '../zoom'
import { STRETCH } from './geometry'
import { addVoxels } from './voxel-mesh'

const HALO_Y = 0.015 // under the blob shadows and the selection
const SPARKLES_DZ = 0.45 // in front of the whole chest

/** The treasure chest of the 3D view. It never moves. */
export class Chest3D {
  private halo: Phaser.GameObjects.Mesh3D
  private parts: { setVisible(value: boolean): unknown; destroy(): void }[]

  constructor(scene: Phaser.Scene, world: Phaser.GameObjects.World3D, { r, c }: Pos) {
    const size = scene.textures.getFrame(CHEST_HALO)!.realWidth / TILE
    this.halo = world.addPlane(c, HALO_Y, r + HALO_DY / TILE, size, size, CHEST_HALO).setLighting(false).setTransparent()
    const sparkles = world.addBillboard(c, 0, r + SPARKLES_DZ, CHEST_SPARKLES, 0)
    sparkles.setSizeToFrame(1 / TILE).setScale(1, STRETCH, 1).setLighting(false)
    sparkles.play(CHEST_SPARKLES)
    this.parts = [this.halo, sparkles, ...addVoxels(world, scene.textures, CHEST_MODEL, c, r)]
  }

  setVisible(visible: boolean): void { for (const part of this.parts) part.setVisible(visible) }

  update(time: number): void { this.halo.setAlpha(haloAlpha(time)) }

  destroy(): void { for (const part of this.parts) part.destroy() }
}
