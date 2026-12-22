// Generates the images of the treasure chest from its voxel model (tools/props/chest.mjs):
//   node tools/gen-chest.mjs [--out dir]
//   chest.png            slices, like a row of a theme's props.png
//   chest_halo.png       light on the floor
//   chest_sparkles.png   12 frames of 24×30, over the chest
//   portraits/chest.png  picture of its dialog
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { FLAT_H, flatten, readModel } from '../src/game/render/voxels.ts'
import { chest, HALO, halo, portraitBack, SPARKLE, sparkles } from './props/chest.mjs'
import { slices } from './props/voxel.mjs'
import { image, N, set } from './terrains/lib.mjs'

const { values } = parseArgs({ options: { out: { type: 'string', default: 'public/assets/npcs' } } })
mkdirSync(join(values.out, 'portraits'), { recursive: true })
const save = (file, { w, h, d }, opaque) => {
  const img = sharp(d, { raw: { width: w, height: h, channels: 4 } })
  return (opaque ? img.removeAlpha() : img).png().toFile(join(values.out, `${file}.png`))
}

const sheet = slices([chest()])
const flat = flatten(readModel({ width: sheet.w, height: sheet.h, data: sheet.d }, 0))
const portrait = image(N, N)
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const i = ((y + FLAT_H - N - 3) * N + x) * 4
  set(portrait, x, y, flat[i + 3] ? [flat[i], flat[i + 1], flat[i + 2]] : portraitBack(x, y))
}
await save('chest', sheet)
await save('chest_halo', halo())
await save('chest_sparkles', sparkles())
await save('portraits/chest', portrait, true)
console.log(`chest (halo ${HALO}px, ${SPARKLE.frames} frames of sparkles) -> ${values.out}`)
