// Generates the terrain skins of every theme (original pixel art, deterministic).
//   node tools/gen-terrains.mjs [theme ...] [--out dir]
// Each theme (tools/terrains/*.mjs) is a palette plus a few "what colour goes here" functions and
// drawings; the builder below turns it into the sheets the map layers use. Tweak a theme and re-run.
//   floors.png  20×20 frames, one row per kind: plain (6), foot of a wall (3), tile 2 (3), tile 3 (3)
//   walls.png   20×20 frames: a column per combination of open sides, a row per variant (top + front)
//   motifs.png  two 3×3-tile and two 2×2-tile floor drawings side by side
// `src/game/render/skin.ts` decides where each one goes and must agree with this layout.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { cave } from './terrains/cave.mjs'
import { crypt } from './terrains/crypt.mjs'
import { inferno } from './terrains/inferno.mjs'
import { filled, get, image, N, paste, set } from './terrains/lib.mjs'
import { plateau } from './terrains/plateau.mjs'
import { swamp } from './terrains/swamp.mjs'
import { village } from './terrains/village.mjs'

// A theme provides:
// floor(v) / top(v) / face(v): variant v's painter, called with (k, x, y): the ground, a wall's top
//   surface and its front (y 0..8). details / topDetails / faceDetails: what each variant adds, or null.
// foot, decorA, decorB, motifs: drawings over the plain floor.
// rim: [shade, mid, light, bright] of the wall's edge; rimAt(o) picks its colour.
// wobble: inward offset of each edge, 0 at both ends so tiles join. corner: radius.
const THEMES = { cave, crypt, plateau, inferno, swamp, village }

const LIP = 9 // row where a wall's top surface ends and its front face begins
const FACE_TOP = LIP + 2 // the face spans rows 11..19
const SIDES = ['', 'e', 'es', 'esw', 'ew', 'n', 'ne', 'nes', 'nesw', 'new', 'ns', 'nsw', 'nw', 's', 'sw', 'w']
const VARIANTS = 6
const MOTIF_SIZES = [3, 3, 2, 2]

function floorTile(t, v, draw) {
  const img = image(N, N)
  const paint = t.floor(v)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(img, x, y, paint(y * N + x, x, y))
  draw?.(img)
  return img
}

/** A wall whose sides in `dirs` (n/e/s/w) touch the floor; `s` shows the front face. */
function wallTile(t, base, dirs, v) {
  const img = image(N, N)
  const [n, e, s, w] = [...'nesw'].map((d) => dirs.includes(d))
  const top = t.top(v), face = t.face(v)
  const onTop = image(N, N), onFace = image(N, N - FACE_TOP)
  t.topDetails[v]?.(onTop)
  t.faceDetails[v]?.(onFace)
  const R = t.corner
  const round = (p, q) => (p < R && q < R ? R - Math.round(Math.hypot(R - p, R - q)) : Math.min(p, q))
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x
    // distance to each open edge
    const de = e ? N - 1 - x - t.wobble.e[y] : 99
    const dw = w ? x - t.wobble.w[y] : 99
    const dn = n ? y - t.wobble.n[x] : 99
    const dLip = s ? LIP + t.wobble.s[x] + 1 - y : 99 // 1 = bright edge, 0 = shaded underside, < 0 = face
    if (dLip < 0) {
      const fy = Math.max(0, y - FACE_TOP)
      set(img, x, y, de <= 0 || dw <= 0 ? t.outline : filled(onFace, x, fy) ? get(onFace, x, fy) : face(k, x, fy))
      continue
    }
    const depth = Math.min(round(dn, de), round(dn, dw))
    if (depth < 0) set(img, x, y, get(base, x, y))
    else if (depth === 0) set(img, x, y, t.outline)
    else if (depth <= 2 || dLip <= 1)
      set(img, x, y, t.rimAt({ k, outer: depth === 1 || (depth > 2 && dLip === 1), along: dLip <= 1 || dn <= 2 ? x : y }))
    else set(img, x, y, filled(onTop, x, y) ? get(onTop, x, y) : top(k, x, y))
  }
  return img
}

/** 4×20 overlay for an inner corner: joins a side rim to the neighbour's front face. */
function diagonalTile(t, side) {
  const img = image(4, N)
  const col = (x) => (side === 'e' ? x : 3 - x)
  for (let y = LIP; y < N; y++) {
    set(img, col(1), y, t.rim[y === LIP ? 2 : 0])
    set(img, col(2), y, t.rim[y % 5 === 4 ? 0 : 2])
    set(img, col(3), y, y < FACE_TOP ? t.rim[2 - (y - LIP) * 2] : t.outline)
  }
  return img
}

function dotTile(t) {
  const img = image(2, 3)
  for (const x of [0, 1]) [2, 2, 0].forEach((c, y) => set(img, x, y, t.rim[c]))
  return img
}

/** Puts same-sized images in a grid, one array per row. */
function sheet(rows) {
  const img = image(N * Math.max(...rows.map((r) => r.length)), N * rows.length)
  rows.forEach((row, r) => row.forEach((tile, c) => paste(img, tile, c * N, r * N)))
  return img
}

function motifSheet(t) {
  const img = image(N * MOTIF_SIZES.reduce((a, b) => a + b), N * Math.max(...MOTIF_SIZES))
  let x = 0
  t.motifs.forEach((draw, i) => {
    const size = MOTIF_SIZES[i]
    const motif = sheet(Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => floorTile(t, (r * 2 + c) % 3))))
    draw(motif)
    paste(img, motif, x, 0)
    x += size * N
  })
  return img
}

function buildTheme(t) {
  const variants = Array.from({ length: VARIANTS }, (_, v) => v)
  const over = (draws) => draws.map((draw, i) => floorTile(t, i % 3, draw))
  const base = floorTile(t, 0)
  const files = {
    floors: sheet([variants.map((v) => floorTile(t, v, t.details[v])), over(t.foot), over(t.decorA), over(t.decorB)]),
    walls: sheet(variants.map((v) => SIDES.map((d) => wallTile(t, base, d, v)))),
    motifs: motifSheet(t),
    solid_dot_n: dotTile(t),
  }
  for (const d of ['e', 'w', 'ne', 'nw']) files[`solid_diagonal_${d}`] = diagonalTile(t, d.at(-1))
  return files
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { out: { type: 'string', default: 'public/assets/terrains' } },
})
for (const name of positionals.length ? positionals : Object.keys(THEMES)) {
  if (!THEMES[name]) throw new Error(`Unknown theme "${name}" (${Object.keys(THEMES).join(', ')})`)
  const dir = join(values.out, name)
  mkdirSync(dir, { recursive: true })
  const files = buildTheme(THEMES[name]())
  for (const [file, { w, h, d }] of Object.entries(files))
    await sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toFile(join(dir, `${file}.png`))
  console.log(`${name}: ${Object.keys(files).length} images -> ${dir}`)
}
