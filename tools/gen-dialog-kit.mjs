// Gothic dialog kit: 9-slice pieces for the sheets (src/ui/panels), one image pixel per art pixel.
//   node tools/gen-dialog-kit.mjs
import sharp from 'sharp'

const DIR = 'public/assets/ui/hud'
const BLACK = [5, 4, 4]
const STONE = { light: [112, 101, 86], mid: [70, 62, 54], dark: [36, 31, 28] }
const BRONZE = { light: [214, 160, 74], mid: [150, 98, 38], dark: [78, 47, 17] }

// Fixed-seed noise so the art is the same on every run.
let seed = 7
const rand = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff
  return seed / 0x7fffffff
}
const shade = (c, k) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * k))))

function canvas(w, h) {
  const data = Buffer.alloc(w * h * 4)
  return {
    w, h,
    set(x, y, c) { if (x >= 0 && y >= 0 && x < w && y < h) data.set([...c, 255], (y * w + x) * 4) },
    save: (name) => sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toFile(`${DIR}/${name}.png`),
  }
}

/** Distance to the edge of a w×h box whose corners are notched `cut` px in; negative outside. */
function depth(x, y, w, h, cut) {
  const dx = Math.min(x, w - 1 - x)
  const dy = Math.min(y, h - 1 - y)
  return cut ? Math.min(dx, dy, Math.max(dx, dy) - cut) : Math.min(dx, dy)
}

/** Concentric rings from the outside in, lit from the top left; `fill(x, y)` paints the inside, if any. */
function rings(c, inset, cut, colors, fill) {
  const w = c.w - inset * 2
  const h = c.h - inset * 2
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = depth(x, y, w, h, cut)
    if (d < 0) continue
    const lit = Math.min(x, y) <= Math.min(w - 1 - x, h - 1 - y) ? 1.08 : 0.85 // top and left sides catch the light
    if (d < colors.length) c.set(x + inset, y + inset, shade(colors[d], lit))
    else if (fill) c.set(x + inset, y + inset, fill(x, y))
  }
}

/** Bronze diamond stud of radius `r` centred on (cx, cy). */
function rivet(c, cx, cy, r) {
  for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
    const d = Math.abs(x) + Math.abs(y)
    if (d > r + 1) continue
    c.set(cx + x, cy + y, d === r + 1 ? BLACK : x + y < 0 ? BRONZE.light : x + y === 0 ? BRONZE.mid : BRONZE.dark)
  }
}
const corners = (c, at, r) => {
  for (const x of [at, c.w - 1 - at]) for (const y of [at, c.h - 1 - at]) rivet(c, x, y, r)
}

// Window frame: slice 11, open centre.
const frame = canvas(48, 48)
rings(frame, 2, 0, [BLACK, STONE.light, STONE.mid, STONE.dark, BLACK, BRONZE.mid, BRONZE.dark, BLACK])
corners(frame, 5, 4)
await frame.save('dialog-frame')

// Portrait and ✕ frame: slice 5.
const slot = canvas(24, 24)
rings(slot, 0, 0, [BLACK, STONE.light, STONE.mid, STONE.dark, BLACK], () => [16, 14, 14])
corners(slot, 2, 1)
await slot.save('dialog-slot')

// Buttons: slice 6, notched corners. The centre is stretched, so it stays flat.
const btn = (name, edge, face) => {
  const c = canvas(24, 24)
  rings(c, 0, 2, [BLACK, edge.light, edge.dark, BLACK], (_x, y) => (y === 4 ? shade(face, 1.45) : y === c.h - 5 ? shade(face, 0.65) : face))
  return c.save(name)
}
await btn('dialog-btn', BRONZE, [92, 22, 14])
await btn('dialog-btn-secondary', STONE, [37, 32, 30])

// Fill: 64×64 tile of soft dark blotches (two octaves of wrapped value noise).
const SIZE = 64
const octave = (cells) => {
  const g = Array.from({ length: cells * cells }, rand)
  const at = (x, y) => g[(y % cells) * cells + (x % cells)]
  return (x, y) => {
    const [u, v] = [(x * cells) / SIZE, (y * cells) / SIZE]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const [a, b] = [u - i, v - j]
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
  }
}
const [coarse, fine] = [octave(6), octave(20)]
const fill = canvas(SIZE, SIZE)
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
  const k = Math.round((0.65 + coarse(x, y) * 0.45 + fine(x, y) * 0.3) * 12) / 12
  fill.set(x, y, shade([17, 15, 15], k))
}
await fill.save('dialog-fill')
