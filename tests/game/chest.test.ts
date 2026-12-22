import { existsSync } from 'node:fs'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { CHEST_HALO, CHEST_IMAGE, CHEST_SPARKLES, haloAlpha, SPARKLES_FRAME, SPARKLES_FRAMES } from '../../src/game/render/chest'
import { buildMesh, LAYERS, readModel, VOXELS } from '../../src/game/render/voxels'

const file = (key: string) => `public/assets/${key}.png`

describe('treasure chest', () => {
  it('is a voxel model with a lit part and a glowing one', async () => {
    const { data, info } = await sharp(file(CHEST_IMAGE)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    expect([info.width, info.height]).toEqual([VOXELS * LAYERS, VOXELS])
    const model = readModel({ width: info.width, height: info.height, data }, 0)
    for (const glow of [false, true]) expect(buildMesh(model, glow, 1).indices.length).toBeGreaterThan(0)
  })

  it('has every frame of its sparkles', async () => {
    const { width, height } = await sharp(file(CHEST_SPARKLES)).metadata()
    expect([width, height]).toEqual([SPARKLES_FRAME.frameWidth * SPARKLES_FRAMES, SPARKLES_FRAME.frameHeight])
  })

  it('has a halo that breathes without ever going out', () => {
    expect(existsSync(file(CHEST_HALO))).toBe(true)
    const alphas = Array.from({ length: 100 }, (_, i) => haloAlpha(i * 50))
    expect(Math.min(...alphas)).toBeGreaterThan(0.5)
    expect(Math.max(...alphas)).toBeLessThanOrEqual(1)
  })
})
