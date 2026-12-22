// Generates the props (scenery with volume) of every theme.
//   node tools/gen-props.mjs [theme ...] [--out dir]
// Each model in tools/props/models.mjs is made of voxels and saved in props.png as its horizontal slices:
// a row per prop, in the order of src/data/Props.json, and a 20×20 frame per layer, from the floor up.
// Pixels that aren't fully opaque shine by themselves. `src/game/render/voxels.ts` turns the slices into
// a 3D mesh and into the 2D view's sprite, so retouching props.png changes both.
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { PROPS } from './props/models.mjs'
import { slices } from './props/voxel.mjs'

const LOW_LAYERS = 9 // what a prop with someone behind it may take without hiding them

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { out: { type: 'string', default: 'public/assets/terrains' } },
})
const catalog = JSON.parse(readFileSync(new URL('../src/data/Props.json', import.meta.url), 'utf8'))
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
  mkdirSync(dir, { recursive: true })
  await sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toFile(join(dir, 'props.png'))
  console.log(`${theme}: ${kinds.length} props -> ${dir}/props.png`)
}
