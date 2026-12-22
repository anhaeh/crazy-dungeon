import * as Phaser from 'phaser'
import type { Pos } from '../../core/types'
import { TILE } from '../zoom'
import { CHEST_HALO, CHEST_MODEL, CHEST_SPARKLES, HALO_DY, haloAlpha } from './chest'
import { DEPTH, rowDepth } from './relief'
import { voxelTexture } from './voxel-models'

/** The treasure chest of the 2D view. It never moves. */
export class Chest2D {
  private halo: Phaser.GameObjects.Image
  private parts: (Phaser.GameObjects.Image | Phaser.GameObjects.Sprite)[]

  constructor(scene: Phaser.Scene, { r, c }: Pos) {
    const x = (c + 0.5) * TILE
    const foot = (r + 1) * TILE
    this.halo = scene.add.image(x, foot - TILE / 2 + HALO_DY, CHEST_HALO).setDepth(DEPTH.shadow)
    this.parts = [
      this.halo,
      scene.add.image(x, foot, voxelTexture(scene.textures, CHEST_MODEL)).setOrigin(0.5, 1).setDepth(rowDepth(r)),
      scene.add.sprite(x, foot, CHEST_SPARKLES).setOrigin(0.5, 1).setDepth(rowDepth(r) + 0.0001).play(CHEST_SPARKLES),
    ]
  }

  setVisible(visible: boolean): void { for (const part of this.parts) part.setVisible(visible) }

  update(time: number): void { this.halo.setAlpha(haloAlpha(time)) }

  destroy(): void { for (const part of this.parts) part.destroy() }
}
