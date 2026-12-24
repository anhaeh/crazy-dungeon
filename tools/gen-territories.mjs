// Voxel dioramas for the campaign territory select.
//   node tools/gen-territories.mjs
// Writes public/assets/campaign/<id>.png, one isometric picture per territory.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { renderIso } from './campaign/iso.mjs'
import { SCENES } from './campaign/scenes.mjs'

const out = 'public/assets/campaign'
mkdirSync(out, { recursive: true })
for (const [id, build] of Object.entries(SCENES)) {
  const { w, h, buf } = renderIso(build())
  await sharp(buf, { raw: { width: w, height: h, channels: 4 } }).png().toFile(join(out, `${id}.png`))
  console.log(`${id}: ${w}×${h}`)
}
