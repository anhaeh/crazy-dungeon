import * as Phaser from 'phaser'
import type { Theme } from '../../core/types'
import { props } from '../../data'
import { terrainKey } from '../scenes/BootScene'
import { FLAT_H, flatten, readModel, VOXELS } from './voxels'
import type { Pixels, VoxelModel } from './voxels'

/** Where a voxel model is: the texture with its slices and its row there. */
export interface ModelRef { sheet: string; row: number }

export const propRef = (theme: Theme, id: string): ModelRef => ({ sheet: terrainKey(theme, 'props'), row: props[theme].findIndex((p) => p.id === id) })
export const modelKey = ({ sheet, row }: ModelRef) => `voxels:${sheet}:${row}`

const sheets = new WeakMap<object, Pixels>()

export function voxelModel(textures: Phaser.Textures.TextureManager, { sheet, row }: ModelRef): VoxelModel {
  const image = textures.get(sheet).getSourceImage() as HTMLImageElement
  let pixels = sheets.get(image)
  if (!pixels) {
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(image, 0, 0)
    sheets.set(image, pixels = ctx.getImageData(0, 0, image.width, image.height))
  }
  return readModel(pixels, row)
}

/** Texture of a model for the 2D view, made the first time it is asked for. */
export function voxelTexture(textures: Phaser.Textures.TextureManager, ref: ModelRef): string {
  const name = modelKey(ref)
  if (!textures.exists(name)) {
    const tex = textures.createCanvas(name, VOXELS, FLAT_H)!
    tex.getContext().putImageData(new ImageData(flatten(voxelModel(textures, ref)), VOXELS, FLAT_H), 0, 0)
    tex.refresh()
  }
  return name
}
