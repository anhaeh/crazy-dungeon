// Generates the terrain tiles of every theme (original pixel art, deterministic).
//   node tools/gen-terrains.mjs [theme ...] [--out dir]
// Each theme below is a palette plus a few "what colour goes here" functions; the shared
// builder turns it into the 24 images the map layer needs. Tweak a theme and re-run.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import sharp from 'sharp'

const N = 20 // tile size
const LIP = 9 // row where a wall's top surface ends and its front face begins
const FACE_TOP = LIP + 2 // the face spans rows 11..19, i.e. fy 0..8

// --- helpers -----------------------------------------------------------------------------------

const pal = (...hexes) => hexes.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))
const digits = (s) => [...s].map(Number)
const clamp = (v, max) => Math.max(0, Math.min(max, v))
const mod = (v, m) => ((v % m) + m) % m

function rand(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One random value per pixel. */
function noise(seed) {
  const r = rand(seed)
  return Array.from({ length: N * N }, () => r())
}

/** Tileable cells, one entry per pixel: [distance to its centre, gap to the next cell, cell id]. `sy` > 1 flattens them. */
function cells(seed, count, sy = 1) {
  const r = rand(seed)
  const pts = Array.from({ length: count }, () => [r() * N, r() * N])
  const wrap = (d) => Math.min(Math.abs(d), N - Math.abs(d))
  return Array.from({ length: N * N }, (_, k) => {
    const d = pts
      .map(([px, py], id) => [Math.hypot(wrap((k % N) - px), wrap(Math.floor(k / N) - py) * sy), id])
      .sort((p, q) => p[0] - q[0])
    return [d[0][0], d[1][0] - d[0][0], d[0][1]]
  })
}

const image = (w, h) => ({ w, h, d: new Uint8Array(w * h * 4) })
function set(img, x, y, c) {
  if (c && x >= 0 && y >= 0 && x < img.w && y < img.h) img.d.set([...c, 255], (y * img.w + x) * 4)
}
function get(img, x, y) {
  return [...img.d.subarray((y * img.w + x) * 4, (y * img.w + x) * 4 + 3)]
}
/** Stamps ASCII art; characters missing from `key` are transparent. */
function stamp(img, x0, y0, rows, key) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => set(img, x0 + x, y0 + y, key[ch])))
}

// --- themes ------------------------------------------------------------------------------------
// floor(k,x,y) / top(k,x,y): colour of the ground / of the wall's top surface.
// rim: [shade, mid, light, bright] of the wall's edge; rimAt(o) picks its colour.
// face(k,x,fy): colour of the wall's front. wobble: inward offset of each edge, 0 at both ends so tiles join.
// decorA / decorB: draw the two rare floor variants over the plain floor.

function cave() {
  const EARTH = pal('#28181b', '#321f21', '#3a2424', '#472b27', '#58372d')
  const STONE = pal('#332827', '#42342f', '#4e3f39', '#594840', '#665348')
  const RIM = pal('#3d2f2b', '#6b5344', '#917259', '#b8946e')
  const FACE = pal('#171216', '#2a2122', '#3a2d2c', '#4a3a36', '#5e4a41')
  const MUSH = pal('#1c4a4c', '#2f8a83', '#6fd0b8', '#cfc3a4')
  const f = noise(3), run = noise(17), t = cells(41, 22, 1.7), w = noise(12)
  const strata = digits('23124312342132413213'), drip = digits('57645867564785647586')
  return {
    outline: FACE[0], rim: RIM, corner: 6,
    wobble: {
      n: digits('00111000011100001100'), e: digits('00011100001110011000'),
      w: digits('00110011100001110000'), s: digits('00011100011000111000'),
    },
    floor(k, x, y) { // short horizontal streaks of packed earth
      const s = run[y * N + mod(x + y * 7, N) - (mod(x + y * 7, N) % 3)]
      return EARTH[clamp((s < 0.25 ? 1 : s < 0.75 ? 2 : 3) + (f[k] > 0.88 ? 1 : f[k] < 0.18 ? -1 : 0), 4)]
    },
    top(k) {
      const [d, gap] = t[k]
      return STONE[clamp((gap < 0.6 ? 1 : gap < 1.4 ? 2 : d < 1.3 ? 4 : 3) - (w[k] < 0.15 ? 1 : 0), 4)]
    },
    rimAt({ k, outer, along }) { // cobbles
      if (along % 4 === 3) return outer ? RIM[0] : FACE[2]
      return RIM[outer ? (w[k] > 0.65 ? 3 : 2) : w[k] > 0.5 ? 1 : 0]
    },
    face(k, x, fy) { // rock strata ending in stalactites, over a dark hollow with rubble
      if (fy === 8) return x % 5 === 1 || x % 7 === 3 ? RIM[1] : FACE[1]
      if (fy === 7 && (x % 5 === 1 || w[k] > 0.85)) return RIM[0]
      if (fy > drip[x]) return FACE[0]
      if (fy === drip[x]) return FACE[1]
      if (w[k] > 0.965) return RIM[3] // ore glint
      return FACE[clamp(strata[x] + (fy < 2 ? 0 : -1) + (w[k] > 0.7 ? 1 : 0), 4)]
    },
    decorA(img) { // loose rocks
      const key = { 0: FACE[0], 1: STONE[2], 2: RIM[1], 3: RIM[2] }
      stamp(img, 3, 5, ['..332..', '.33221.', '.32211.', '0211110', '.00000.'], key)
      stamp(img, 11, 11, ['.332.', '32211', '02110', '.000.'], key)
      stamp(img, 6, 14, ['32.', '210', '00.'], key)
      stamp(img, 13, 5, ['32', '10'], key)
    },
    decorB(img) { // glowing mushrooms
      const key = { 0: EARTH[0], 1: MUSH[0], 2: MUSH[1], 3: MUSH[2], 4: MUSH[3] }
      stamp(img, 4, 5, ['..232..', '.23322.', '2322221', '1.141.1', '...4...', '..040..'], key)
      stamp(img, 11, 9, ['.232.', '23221', '1.4.1', '..4..', '.000.'], key)
      stamp(img, 7, 13, ['232', '141', '040'], key)
    },
  }
}

function crypt() {
  const STONE = pal('#0e0d11', '#17151a', '#201e23', '#29262c', '#333037', '#3e3b42')
  const MARBLE = pal('#33374a', '#3b3f52', '#43475b', '#4d5268', '#5b6179')
  const RIM = pal('#262a38', '#3a4054', '#59617a', '#7d86a0')
  const FACE = pal('#09090c', '#121318', '#1c1e26', '#2b2f3c', '#3f4558')
  const OLD = pal('#5a554d', '#79715f')
  const WATER = pal('#070a10', '#0c141d', '#12202d', '#1d3344', '#3c5c70', '#7f9fb0')
  const f = noise(21), w = noise(33), vein = noise(8)
  /** Rounded 10×10 cobble, lit from the top left; returns a STONE index. */
  const cobble = (k, x, y) => {
    const cx = x % 10, cy = y % 10
    if (cx === 0 || cy === 0) return f[k] > 0.8 ? 1 : 0
    const corner = (cx === 1 || cx === 9) && (cy === 1 || cy === 9)
    if (corner) return 1
    if (cx === 9 || cy === 9) return 2
    if (cx === 1 || cy === 1) return 4
    return 3 + (f[k] > 0.85 ? 1 : f[k] < 0.15 ? -1 : 0)
  }
  const NICHE = [ // two arches: an empty one and one holding a skull (b = bone)
    '44444444444444444444',
    '43322223344332222334',
    '43211112344321111234',
    '43100001344310bb0134',
    '4310000134431bbbb134',
    '4310000134431b0b0134',
    '43100001344310bbb134',
    '43211112344321111234',
    '22222222222222222222',
  ]
  return {
    outline: FACE[0], rim: RIM, corner: 0,
    wobble: { n: digits('0'.repeat(N)), e: digits('0'.repeat(N)), w: digits('0'.repeat(N)), s: digits('0'.repeat(N)) },
    floor: (k, x, y) => STONE[cobble(k, x, y)],
    top(k, x, y) { // polished marble with diagonal veins
      const v = vein[mod(x - y, N) * N + (mod(x + y, N) >> 2)] // short segments along each diagonal
      return MARBLE[clamp((v > 0.82 ? 3 : v < 0.25 ? 1 : 2) + (w[k] > 0.96 ? 1 : w[k] < 0.05 ? -1 : 0), 4)]
    },
    rimAt({ k, outer, along }) { // bevelled blocks
      if (along % 10 === 9) return RIM[0]
      return RIM[outer ? (along % 10 === 0 || w[k] > 0.9 ? 3 : 2) : 0]
    },
    face(k, x, fy) {
      const ch = NICHE[fy][x]
      if (ch === 'b') return OLD[fy < 5 ? 1 : 0]
      return FACE[clamp(+ch - (ch === '4' && w[k] < 0.15 ? 1 : 0), 4)]
    },
    decorA(img) { // shattered cobbles: bare dirt and rubble
      const r = rand(15)
      for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) {
        const d = Math.hypot((x - 10) / 8, (y - 10.5) / 6.5) + r() * 0.3
        if (d < 1) set(img, x, y, STONE[r() < 0.3 ? 0 : 1])
      }
      const key = { 0: STONE[0], 1: STONE[2], 2: STONE[3], 3: STONE[5] }
      stamp(img, 5, 6, ['.333.', '32221', '12210', '.000.'], key)
      stamp(img, 11, 10, ['.33.', '3221', '2210', '000.'], key)
      stamp(img, 6, 13, ['332', '110', '00.'], key)
      stamp(img, 12, 6, ['32', '10'], key)
      stamp(img, 10, 15, ['32', '00'], key)
    },
    decorB(img) { // puddle of dark water: shaded far bank, lit near bank, a few ripples
      const key = { 0: WATER[0], 1: WATER[1], 2: WATER[2], 3: WATER[3], 4: WATER[4], 5: WATER[5] }
      stamp(img, 1, 5, [
        '...0000...........',
        '.00111100...0000..',
        '01111111100011110.',
        '011222111111111110',
        '311111111123442113',
        '.33111111111111113',
        '...31123321111133.',
        '..0111111111113...',
        '.0112454321111133.',
        '.31111111111221113',
        '..333111111111113.',
        '.....33331113333..',
        '.........333......',
      ], key)
      stamp(img, 3, 17, ['010', '.3.'], key) // stray drop
    },
  }
}

function plateau() {
  const SOIL = pal('#25271f', '#2d2f27', '#35362d', '#3d3d34', '#48473c')
  const ROCK = pal('#474645', '#53514f', '#5a5856', '#625f5d', '#6d6b66')
  const RIM = pal('#4a4a42', '#74736a', '#98968c', '#bdbbb0')
  const FACE = pal('#0b0c0b', '#1b1c1a', '#2a2b28', '#3b3c38', '#4f504a')
  const LEAF = pal('#0f1f0c', '#1a3511', '#294e18', '#426f25')
  const PETAL = pal('#d8d2c0', '#d9a62e')
  const f = noise(14), blobs = cells(19, 14), w = noise(27), t = cells(52, 6)
  const ivy = digits('46520013641000257310')
  return {
    outline: FACE[0], rim: RIM, corner: 7,
    wobble: {
      n: digits('00000011221101100000'), e: digits('00000001122211000000'),
      w: digits('00000011222110110000'), s: digits('00112100011221100000'),
    },
    floor(k) {
      const patch = [1, 2, 2, 3][blobs[k][2] % 4]
      return SOIL[clamp((patch + 2) / 2 + (f[k] > 0.8 ? 1 : f[k] < 0.25 ? -1 : 0) | 0, 4)]
    },
    top(k) { // weathered slab: hairline cracks
      const [, gap] = t[k]
      if (gap < 0.45 && w[k] > 0.4) return ROCK[1]
      return ROCK[clamp(2 + (w[k] > 0.8 ? 1 : w[k] < 0.2 ? -1 : 0) + (gap < 1.4 && gap >= 0.45 ? 1 : 0), 4)]
    },
    rimAt({ k, outer, along }) { // chipped limestone with moss in the joints
      if (w[k] < 0.13) return LEAF[outer ? 3 : 2]
      if (along % 7 === 6) return outer ? RIM[1] : FACE[3]
      return RIM[outer ? (w[k] > 0.55 ? 3 : 2) : w[k] > 0.5 ? 1 : 0]
    },
    face(k, x, fy) { // dark rock behind hanging ivy
      const len = ivy[x]
      if (fy < len) return LEAF[clamp((w[k] > 0.75 ? 3 : w[k] > 0.35 ? 2 : 1) - (fy === len - 1 ? 1 : 0), 3)]
      if (fy === len && len > 0) return LEAF[0]
      if (fy === 8) return w[k] > 0.6 ? LEAF[1] : FACE[0]
      return FACE[clamp((x % 6 === 0 ? 0 : 2) + (w[k] > 0.7 ? 1 : w[k] < 0.3 ? -1 : 0) + (fy < 3 ? 1 : 0), 4)]
    },
    decorA(img) { // grass tufts
      const key = { 0: SOIL[0], 1: LEAF[0], 2: LEAF[1], 3: LEAF[2], 4: LEAF[3] }
      stamp(img, 3, 4, ['4...3..', '.3.4..4', '.32.33.', '2.3232.', '.22321.', '0111110'], key)
      stamp(img, 11, 10, ['..4..3', '3..34.', '.3232.', '.2321.', '011110'], key)
      stamp(img, 4, 14, ['4.3', '232', '011'], key)
    },
    decorB(img) { // wild flowers among creeping leaves
      const key = { 1: LEAF[0], 2: LEAF[1], 3: LEAF[2], 4: LEAF[3], p: PETAL[0], y: PETAL[1] }
      stamp(img, 3, 4, [
        '..p.......43..', '.pyp.....34...', '..p..4..321...', '..3.43.32..p..', '..2.32321.pyp.', '43.2323211.p..',
        '.3322.12..23..', '..121p.232.2..', '....pyp1.322..', '...3.p..1..34.', '..43.2.......4', '...12.........',
      ], key)
    },
  }
}

function inferno() {
  const BASALT = pal('#171214', '#231c1e', '#2a2224', '#322829', '#3b3030')
  const FLESH = pal('#260a0c', '#3a1012', '#4e1716', '#61201b', '#762c22')
  const BONE = pal('#3d2c24', '#6f5a45', '#9a8465', '#c4b08a')
  const LAVA = pal('#4a1108', '#a82c0a', '#ee6a12', '#ffc440')
  const FACE = pal('#080506', '#12090a', '#1f0d0d')
  const BLOOD = pal('#2c0a0b', '#420e0f')
  const f = noise(5), slabs = cells(31, 26), flesh = cells(23, 11), w = noise(9)
  const RIBS = ['....32....', '.22.21.22.', '21..32..12', '.22.21.22.', '21..32..12', '.11.21.11.']
  return {
    outline: FACE[0], rim: BONE, corner: 6,
    wobble: {
      n: digits('00011100000011110000'), e: digits('00001111000001110000'),
      w: digits('00111000001111100000'), s: digits('00001110000011100000'),
    },
    floor(k) {
      const [, gap, id] = slabs[k]
      return BASALT[(gap < 0.7 ? 1 : 2) + (id % 4 === 0 ? 1 : 0) + (f[k] > 0.85 ? 1 : 0) - (f[k] < 0.25 ? 1 : 0)]
    },
    top(k) {
      const [d, gap] = flesh[k]
      return FLESH[clamp((gap < 0.8 ? 0 : gap < 1.7 ? 1 : d < 1.5 ? 3 : 2) + (w[k] > 0.9 ? 1 : w[k] < 0.1 ? -1 : 0), 4)]
    },
    rimAt({ k, outer, along }) { // vertebrae: a joint every 5px, thinner on the inner side
      if (along % 5 === 4) return outer ? BONE[0] : FLESH[0]
      if (!outer && along % 5 === 0) return FLESH[1]
      return BONE[outer ? (w[k] > 0.75 ? 3 : w[k] < 0.2 ? 1 : 2) : w[k] > 0.7 ? 1 : 0]
    },
    face(k, x, fy) { // rib cages over embers
      if (fy === 0) return FACE[0]
      if (fy === 7) return w[k] > 0.85 ? LAVA[1] : w[k] > 0.5 ? LAVA[0] : FACE[2]
      if (fy === 8) return w[k] > 0.85 ? LAVA[2] : w[k] > 0.5 ? LAVA[1] : LAVA[0]
      const rib = RIBS[fy - 1][x % 10]
      return rib === '.' ? FACE[w[k] > 0.7 ? 2 : 1] : BONE[rib - 1]
    },
    decorA(img) { // lava cracks
      const seen = new Set()
      const r = rand(4)
      const walk = (x, y, dx, dy, n) => {
        for (let i = 0; i < n; i++) {
          seen.add(`${x},${y}`)
          if (r() < 0.6) x += dx
          else y += dy
          if (r() < 0.12) y -= dy
        }
      }
      walk(2, 5, 1, 1, 17)
      walk(9, 9, 1, -1, 10)
      walk(8, 10, -1, 1, 9)
      const path = [...seen].map((c) => c.split(',').map(Number))
      for (const [x, y] of path)
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (!seen.has(`${x + u},${y + v}`)) set(img, x + u, y + v, LAVA[0])
      let n = 0
      for (const [x, y] of path) {
        if (x <= 0 || y <= 0 || x >= N - 1 || y >= N - 1) continue
        const d = Math.hypot(x - 9, y - 9)
        set(img, x, y, LAVA[1 + (d < 4 ? (n++ % 3 ? 1 : 2) : d < 7 ? 1 : 0)])
      }
    },
    decorB(img) { // skull and bones in dried blood
      const r = rand(8)
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
        if (Math.hypot((x - 11) / 7.5, (y - 12) / 5.5) + r() * 0.35 < 1) set(img, x, y, BLOOD[r() < 0.35 ? 1 : 0])
      stamp(img, 4, 7, ['..2332....', '.233332...', '.200302...', '.230032...', '..2222....', '..1.1.....'],
        { 0: FACE[0], 1: BONE[0], 2: BONE[1], 3: BONE[2] })
      for (const bone of [[[11, 15], [12, 14], [13, 14], [14, 13], [15, 12]], [[12, 10], [13, 10], [14, 9], [15, 9]]])
        bone.forEach(([x, y], i) => {
          set(img, x, y + 1, FACE[0])
          set(img, x, y, BONE[i === 0 || i === bone.length - 1 ? 2 : 1])
        })
    },
  }
}

const THEMES = { cave, crypt, plateau, inferno }

// --- shared builder ----------------------------------------------------------------------------

function floorTile(t, decor) {
  const img = image(N, N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(img, x, y, t.floor(y * N + x, x, y))
  decor?.(img)
  return img
}

/** A wall whose sides in `dirs` (n/e/s/w) touch the floor; `s` shows the front face. */
function wallTile(t, base, dirs) {
  const img = image(N, N)
  const [n, e, s, w] = [...'nesw'].map((d) => dirs.includes(d))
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
      set(img, x, y, de <= 0 || dw <= 0 ? t.outline : t.face(k, x, Math.max(0, y - FACE_TOP)))
      continue
    }
    const depth = Math.min(round(dn, de), round(dn, dw))
    if (depth < 0) set(img, x, y, get(base, x, y))
    else if (depth === 0) set(img, x, y, t.outline)
    else if (depth <= 2 || dLip <= 1)
      set(img, x, y, t.rimAt({ k, outer: depth === 1 || (depth > 2 && dLip === 1), along: dLip <= 1 || dn <= 2 ? x : y }))
    else set(img, x, y, t.top(k, x, y))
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

function buildTheme(t) {
  const base = floorTile(t)
  const tiles = { base, base_a: floorTile(t, t.decorA), base_b: floorTile(t, t.decorB), solid_dot_n: dotTile(t) }
  for (const d of ['', 'e', 'es', 'esw', 'ew', 'n', 'ne', 'nes', 'nesw', 'new', 'ns', 'nsw', 'nw', 's', 'sw', 'w'])
    tiles[d ? `solid_${d}` : 'solid'] = wallTile(t, base, d)
  for (const d of ['e', 'w', 'ne', 'nw']) tiles[`solid_diagonal_${d}`] = diagonalTile(t, d.at(-1))
  return tiles
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { out: { type: 'string', default: 'public/assets/terrains' } },
})
for (const name of positionals.length ? positionals : Object.keys(THEMES)) {
  if (!THEMES[name]) throw new Error(`Unknown theme "${name}" (${Object.keys(THEMES).join(', ')})`)
  const dir = join(values.out, name)
  mkdirSync(dir, { recursive: true })
  const tiles = buildTheme(THEMES[name]())
  for (const [file, { w, h, d }] of Object.entries(tiles))
    await sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toFile(join(dir, `${file}.png`))
  console.log(`${name}: ${Object.keys(tiles).length} tiles -> ${dir}`)
}
