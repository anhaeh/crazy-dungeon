// Generates the props (scenery with volume) of every theme.
//   node tools/gen-props.mjs [theme ...] [--out dir]
// Each model in tools/props/models.mjs is made of voxels and saved in props.png as its horizontal slices:
// a row per prop, in the order of src/data/Props.json, and a 20×20 frame per layer, from the floor up.
// Pixels that aren't fully opaque shine by themselves. `src/game/render/voxels.ts` turns the slices into
// a 3D mesh and into the 2D view's sprite, so retouching props.png changes both.
// portraits/<id>.png is the picture of each one for the card of the selected prop.
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { FLAT_H, flatten, readModel, VOXELS } from '../src/game/render/voxels.ts'
import { PROPS } from './props/models.mjs'
import { slices } from './props/voxel.mjs'

const LOW_LAYERS = 9 // what a prop with someone behind it may take without hiding them

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { out: { type: 'string', default: 'public/assets/terrains' } },
})
const catalog = JSON.parse(readFileSync(new URL('../src/data/Props.json', import.meta.url), 'utf8'))
const PORTRAIT_BACK = '#17121a'
/** The 2D sprite without its empty margins, centred on a square. */
async function portrait(sheet, row, file) {
  const flat = sharp(flatten(readModel(sheet, row)), { raw: { width: VOXELS, height: FLAT_H, channels: 4 } })
  const { data, info } = await sharp(await flat.png().toBuffer()).trim({ background: '#0000', threshold: 0 }).png().toBuffer({ resolveWithObject: true })
  const side = Math.max(info.width, info.height) + 2
  const left = Math.floor((side - info.width) / 2), top = Math.floor((side - info.height) / 2)
  await sharp({ create: { width: side, height: side, channels: 3, background: PORTRAIT_BACK } }).composite([{ input: data, left, top }]).png().toFile(file)
}

for (const theme of positionals.length ? positionals : Object.keys(catalog)) {
  const kinds = catalog[theme]
  if (!kinds) throw new Error(`Unknown theme "${theme}" (${Object.keys(catalog).join(', ')})`)
  const { w, h, d } = slices(kinds.map(({ id, tall }) => {
    const model = PROPS[theme][id]()
    const height = Math.max(...[...model.cells.keys()].map((at) => +at.split(',')[1])) + 1
    if (!tall && height > LOW_LAYERS) throw new Error(`${theme}/${id} is ${height} layers high; make it tall or lower than ${LOW_LAYERS + 1}`)
    return model
  }))
  const dir = join(values.out, theme)
  mkdirSync(join(dir, 'portraits'), { recursive: true })
  await sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toFile(join(dir, 'props.png'))
  await Promise.all(kinds.map(({ id }, row) => portrait({ width: w, height: h, data: d }, row, join(dir, 'portraits', `${id}.png`))))
  console.log(`${theme}: ${kinds.length} props -> ${dir}/props.png`)
}
