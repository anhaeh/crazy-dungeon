// Target card frame: the hero panel (pj-frame.png) without its heart and with an extra row for the name over the HP bar.
//   node tools/gen-target-frame.mjs
import sharp from 'sharp'

const DIR = 'public/assets/ui/hud'
const CUT = 45 // plain row between the outer edge and the HP bar's frame
const GAP = 52 // 18 px at the panel's scale (623 art px = 216 px)
const HEART = { width: 128, height: 138 }
const EDGE = 40 // outer edge, mirrored from the right side
const STAR = [50, 108] // rows of the right side's star, replaced by the plain edge below it

const { data: src, info } = await sharp(`${DIR}/pj-frame.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const { width, height } = info
const at = (x, y) => (y * width + x) * 4

const art = Buffer.from(src)
for (let y = 0; y < HEART.height; y++) for (let x = 0; x < HEART.width; x++) {
  const from = x < EDGE
    ? at(width - 1 - x, y >= STAR[0] && y < STAR[1] ? STAR[1] : y)
    : at(200, y < CUT || y > 128 ? y : CUT)
  src.copy(art, at(x, y), from, from + 4)
}

// The outer edge's corner bevel ends below the cut, so the sides finish it before repeating a plain row.
const BEVEL_END = 54
const PLAIN_EDGE = 112
const out = Buffer.alloc(width * (height + GAP) * 4)
for (let y = 0; y < height + GAP; y++) for (let x = 0; x < width; x++) {
  const side = x < EDGE || x >= width - EDGE + 3
  const from = side
    ? y < BEVEL_END ? y : y < BEVEL_END + GAP ? PLAIN_EDGE : y - GAP
    : y < CUT ? y : y < CUT + GAP ? CUT : y - GAP
  art.copy(out, at(x, y), at(x, from), at(x, from) + 4)
}
await sharp(out, { raw: { width, height: height + GAP, channels: 4 } }).png().toFile(`${DIR}/target-frame.png`)
