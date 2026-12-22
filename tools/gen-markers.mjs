// Generates the markers of what a hero's passive senses through the fog: public/assets/ui/markers.png.
//   node tools/gen-markers.mjs [--out file]
// A row per marker and a column per frame, in the order and size of `src/game/render/markers.ts`.
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { image, mix, pal, paste, set, stamp } from './terrains/lib.mjs'

const W = 18, H = 27, FRAMES = 8
const BOB = [0, 0, 1, 1, 2, 2, 1, 1]
const MID = 8.5 // centre of the medallion
const INK = pal('#0b0809')[0]
const GOLD = pal('#5a3a16', '#94642a', '#cf9a45', '#f3cf7c', '#fff3c4')
const BONE = pal('#6f5a45', '#a48e6e', '#dcc9a2', '#f4e8c8')

/** `field`: background from the centre out; `gem`: the studs; `icon(img, frame)`: 10×10, drawn at 4, 4. */
const MARKERS = {
  monster: {
    field: pal('#7c1a16', '#5a1012', '#36090c'), gem: pal('#ff6a4a', '#b4241c'),
    icon(img, f) {
      const eye = pal('#ff5a2a', '#ff8a3c', '#ffd070', '#ff8a3c')[(f >> 1) % 4]
      stamp(img, 4, 4, ['h........g', 'h........g', 'hh.bbbb.gg', '.hbbbbbbg.', '..bbbbbc..', '.bkkbbkkc.', '.bkrbbrkc.', '..bbkkbc..', '..cbbbcc..', '...kckc...'],
        { h: GOLD[3], g: GOLD[2], b: BONE[3], c: BONE[2], k: INK, r: eye })
    },
  },
  npc: {
    field: pal('#2c4a86', '#1f3464', '#141f40'), gem: pal('#9fc4ff', '#4670c0'),
    icon(img, f) {
      const dot = (i) => ((f >> 1) % 4 === i ? pal('#d9882a')[0] : pal('#4a3524')[0]) // someone is talking
      stamp(img, 4, 4, ['..pppppp..', '.ppppppppq', 'pppppppppq', 'paapbbpccq', 'paapbbpccq', 'pppppppppq', '.pppppppqq', '..ppqqqqq.', '..pq......', '.pq.......'],
        { p: BONE[3], q: BONE[1], a: dot(0), b: dot(1), c: dot(2) })
    },
  },
  exit: {
    field: pal('#1f5a4c', '#143f38', '#0b2624'), gem: pal('#8ff0c8', '#2f9a7c'),
    icon(img, f) {
      const glow = [0, 0.2, 0.4, 0.6, 0.6, 0.4, 0.2, 0][f]
      const [l, L] = pal('#5fd8b0', '#c8ffe4').map((c, i) => mix(c, [255, 255, 255], glow * (i ? 0.7 : 0.4)))
      const S = pal('#c4c2cc', '#8a8894', '#5a5864')
      stamp(img, 4, 4, ['..ssssss..', '.ssllllst.', '.slLLLLlt.', '.slLLLLlt.', '.slLLLsst.', '.slLLLukt.', '.slLssukt.', '.slLukukt.', '.sssukukt.', 'sssssssttt'],
        { s: S[0], t: S[1], u: S[2], k: INK, l, L })
    },
  },
}

function frame({ field, gem, icon }, f) {
  const pin = image(W, 22)
  for (let y = 0; y < 22; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - MID, y - MID), side = (x - MID + y - MID) / 12 // < 0 towards the light
    if (d <= 6.3) set(pin, x, y, d > 5.6 ? INK : field[d > 4.4 ? 2 : d > 2.6 ? 1 : 0])
    else if (d <= 7.8) set(pin, x, y, GOLD[side < -0.6 ? 3 : side < 0.35 ? 2 : 1])
    else if (d <= 8.8) set(pin, x, y, INK)
    // the point, under the medallion
    const half = [4, 3, 3, 2, 1, 1][y - 16]
    if (half && d > 7.8) { const dx = Math.abs(x - MID); if (dx < half) set(pin, x, y, y === 21 || dx > half - 1 ? INK : GOLD[x < MID ? 3 : 1]) }
  }
  icon(pin, f)
  for (const [x, y] of [[8, 1], [1, 8], [15, 8]]) stamp(pin, x, y, ['ab', 'bb'], { a: gem[0], b: gem[1] })
  if (f >= 1 && f <= 4) { // a glint runs along the rim
    const a = Math.PI * (1.05 + f * 0.13)
    const [x, y] = [Math.round(MID + Math.cos(a) * 7), Math.round(MID + Math.sin(a) * 7)]
    set(pin, x, y, [255, 255, 255]); set(pin, x + 1, y, GOLD[4])
  }
  const img = image(W, H)
  const r = 4.6 - BOB[f] * -0.7 // the lower it floats, the wider its light on the ground
  for (let y = 23; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot((x - MID) / r, (y - 24.9) / 1.7)
    if (d <= 1) set(img, x, y, y === 24 || y === 26 || d > 0.7 ? gem[1] : field[1])
  }
  paste(img, pin, 0, BOB[f])
  return img
}

const { values } = parseArgs({ options: { out: { type: 'string', default: 'public/assets/ui/markers.png' } } })
const kinds = Object.values(MARKERS)
const sheet = image(W * FRAMES, H * kinds.length)
kinds.forEach((kind, row) => { for (let f = 0; f < FRAMES; f++) paste(sheet, frame(kind, f), f * W, row * H) })
await sharp(sheet.d, { raw: { width: sheet.w, height: sheet.h, channels: 4 } }).png().toFile(values.out)
console.log(`${Object.keys(MARKERS).join(', ')} -> ${values.out}`)
