// `<Image>_turn.png`: rows left, right, up; one column per frame of the monster's own front loop, moving the way that loop does.
//   node tools/sprites/gen-monster-turns.mjs
import { isMain, man, OUT, ROOT, sharp } from './env.mjs'
import { frame, M, mirror, PAL, poses } from './monster-parts.mjs'
export const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(255)
const copy = (i) => i.map((r) => [...r])
export const blank = (w, h) => Array.from({ length: h }, () => Array(w).fill(null))
const set = (i, x, y, p) => { if (i[y] && x >= 0 && x < i[0].length) i[y][x] = p }
const dim = (p, k) => p && [...p.slice(0, 3).map((v) => Math.min(255, Math.round(v * k))), 255]
export const paint = (img, id, runs, dx = 0, dy = 0, k = 1) => { for (const [y, x, s] of runs) [...s].forEach((c, i) => {
  if (c === '.') return; if (!PAL[id][c]) throw new Error(`${id}: ${c} in ${s}`); set(img, x + i + dx, y + dy, dim(rgb(PAL[id][c]), k)) }); return img }
export const rows = (g, y0 = 0) => g.map((s, y) => [y + y0, 0, s])
const over = (img, src, dx = 0, dy = 0, pick = () => true) => { src.forEach((r, y) => r.forEach((p, x) => p && pick(x, y) && set(img, x + dx, y + dy, p))); return img }
/** Rows down to `split` drop 1px; the row below is covered, so feet stay put. */
const sink = (img, split) => over(over(blank(img[0].length, img.length), img, 0, 0, (_x, y) => y >= split), img, 0, 1, (_x, y) => y < split)
/** The shading of rows a..b slides 1px down inside a still outline, as in the goblins' nod. */
const nod = (img, a, b) => img.map((r, y) => r.map((p, x) => (y > a && y <= b && p && img[y - 1][x] ? img[y - 1][x] : p)))
const isRed = (p) => p && p[0] > 170 && p[1] < 60 && p[2] < 60

const BAT_BODY = rows(['.....f..f', '.....fd.ff', '.....fjjikfc', '.....fijiiiic', '.....fiijiic', '.....fiijif', '.....ffiiif', '......fiif', '......cffc', '.......h.f'], 2)
const BAT_WING = [
  rows(['....cfi', '...cfhi', '...cfhhi', '..cfhihf', '..chihhf', '..fhhfhc', '.chfhc', '.hf.c', '.c'], 6),
  rows(['....ci', '...cfii', '..cfhiij', '.cfhiihi', '.fhihhf', 'cfhfhfc', 'fhc.fc', 'c...c'], 5),
  rows(['....cii', '.ccfiijj', 'cfijjiih', 'fijiihhf', 'cfhfhhfc', '.fc.ff'], 5),
  rows(['ccc.cii', 'fijjijjj', 'cfiijiih', '.ffhfffc', '..c..c'], 5),
  rows(['c', 'cjc', 'cijc', '.cijjc', '.fiijjj', '..fiijih', '...fhihf', '....ffc'], 1),
  rows(['.c', '.cgc', '.cijc', '..cijc', '..fijjj', '..fiijj', '...fiiih', '....fhhf', '.....fc'], 0),
]
const BAT_STAGE = [0, 1, 2, 3, 4, 5, 4, 2, 1]
const FLAP = new Set([1, 3, 5, 7, 9, 12, 14, 17]), BOB = [0, 0, -1, -1, -2, -2, -3, -3, -3, -3, -3, -3, -3, -3, -3, -3, -2, -1, 0]
const IMP_WING = rows(['..e..e', '.ehe.he', '.ehhehge', 'ehghehge', 'ehgehhge', 'eghehgeg', 'ehgehhge', 'egehge', 'eg.hge', 'e..ge', '...e'], 2)
const SNAKES = [null,
  rows(['...b...c....g', '.bb.g..ac..gc', 'b..gca..gcca', '.g.acacccccag', '.b.gacccgcccca', '.bbgcgccccdddg', 'gg.acccagdddmda', '...accgcaddjjjd', 'gba.cacadjjjjkk', 'b...acaaddjja', '.....aacjja']),
  rows(['.b....c..a.g', 'b.bg.ac..cgc', '...gca..gcca', 'bb.acacccccag', 'g..gacccgcccca', '.bgacgccccdddg', '.b.acccagdddmda', '.g.accgcaddjjjd', 'b.a.cacadjjjjkk', '.g..acaaddjja', '.....aacjja'])]
const GORGON = [0, 1, 2, 1, 2, 0, 0, 0, 0, 0, 0], GLOW = [0, 0, 0, 0, 0, 0, 1, 2, 3, 2, 1]

/** Side view facing right for frame `n`, from the still pose `s`; `left` is the one that ends up mirrored. */
const SIDE = {
  Bat: (_s, n) => { const w = BAT_WING[BAT_STAGE[n]], i = blank(16, 16); paint(i, 'Bat', w, BAT_STAGE[n] > 2 ? 2 : 3, 0, 0.6); paint(i, 'Bat', BAT_BODY); return paint(i, 'Bat', w) },
  Imp: (s, n) => { const i = blank(16, 16), dy = BOB[n]; if (FLAP.has(n)) paint(i, 'Imp', IMP_WING, 0, dy); else over(i, s, 0, dy, (x) => x <= 5); return over(i, s, 0, dy, (x) => x > 5) },
  Gorgon: (s, n) => {
    const i = blank(16, 16), g = GORGON[n], glow = GLOW[n]
    over(i, s, 0, 0, (_x, y) => !g || y >= 10); if (g) paint(i, 'Gorgon', SNAKES[g])
    if (glow) paint(i, 'Gorgon', [[5, 11, 'l'], [8, 13, 'k'], [8, 12, 'i']])
    if (glow > 1) paint(i, 'Gorgon', [[5, 11, 'mmm'], [4, 12, 'l'], [8, 13, 'kk'], [9, 14, 'k']])
    if (glow > 2) { paint(i, 'Gorgon', [[4, 11, 'lm'], [6, 12, 'l'], [10, 14, 'k']]); set(i, 12, 5, [255, 240, 60, 255]) }
    return i
  },
  Viper: (s, n) => {
    const i = copy(s), low = n >= 4 && n <= 8, tongue = n < 2 || n === 10 ? 2 : n < 4 || n === 9 ? 1 : 0
    const bare = s.map((r) => r.map((p) => (p && p[0] === 0xbd && p[1] === 0x2e ? null : p)))
    const out = low ? sink(bare, 11) : bare
    if (tongue) over(out, i, 0, 0, (x, y) => i[y][x] && !bare[y][x] && (tongue === 2 || x < 17))
    paint(out, 'Viper', low ? [[13, 0, 'f'], [14, 0, 'cb']] : tongue === 2 ? [[16, 0, 'f']] : [[15, 0, 'f'], [16, 0, 'b']])
    return out
  },
  Leech: (s, n) => {
    if (n !== 2 && n !== 3) return s
    // the hump stretches up and back, the head and the legs stay
    const i = copy(s); return over(i, s, 0, -1, (x, y) => y <= 9 && x <= 13)
  },
  BlackKnight: (_s, n, left) => {
    const m = M.BlackKnight, i = blank(18, 20), dy = n >= 6 ? 1 : 0, body = paint(blank(18, 20), 'BlackKnight', rows(m.side))
    if (n >= 2 && n <= 4) body.forEach((r) => r.forEach((p, x) => { if (isRed(p)) r[x] = rgb(PAL.BlackKnight.a) }))
    paint(i, 'BlackKnight', left ? m.farL : m.farR, 0, dy); over(i, body)
    return paint(i, 'BlackKnight', left ? m.nearL : m.nearR, 0, dy, dy ? 1.18 : 1)
  },
  Boss_1: (s, n) => (n < 2 ? s : s.map((r, y) => r.map((p, x) => {
    const lid = p && y >= 7 && y <= 15 && y !== 11 && x >= 5 && !Object.entries(PAL.Boss_1).some(([c, h]) => 'cdeg'.includes(c) && h === p.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join(''))
    return lid ? rgb(PAL.Boss_1.e) : p }))),
  Golem: (s, n) => {
    if (!n) return s
    const i = sink(s, 14)
    i.forEach((r) => r.forEach((p, x) => { if (p && p[0] === 0x67 && p[1] === 0x48) r[x] = rgb(PAL.Golem.d) ; if (p && p[0] === 0xb6 && p[1] === 0x77) r[x] = rgb(PAL.Golem.d) }))
    for (let y = 7; y <= 12; y++) { const x = i[y].findIndex(Boolean); set(i, x - 1, y, rgb(PAL.Golem.c)) }
    return i
  },
  IceGolem: (s, n) => {
    const i = copy(s)
    if (n >= 6) paint(i, 'IceGolem', [[6, 11, 'hi']])
    if (n >= 9 && n <= 13) paint(i, 'IceGolem', [[9, 11, 'iii'], [10, 12, 'i']])
    return i
  },
  IronGolem: (s, n) => {
    const i = copy(s)
    // the still pose carries the first frame's ring: clean it, then close it on the chest
    for (let y = 11; y <= 13; y++) i[y] = i[y].map((p) => (p && p[0] > p[1] * 1.6 && p[0] > 24 ? rgb(PAL.IronGolem.b) : p))
    const [cx, cy] = [12.5, 18], [rx, ry] = [[11, 7], [9.5, 6], [8, 5.2], [5.5, 3.6], [3.4, 2.4], [2.4, 1.6], [0, 0]][n]
    if (rx) for (let a = 90; a <= 270 + 45; a += 3) {
      const x = Math.round(cx + Math.cos((a * Math.PI) / 180) * rx), y = Math.round(cy + Math.sin((a * Math.PI) / 180) * ry)
      if (i[y]?.[x] && y > 10) set(i, x, y, rgb(PAL.IronGolem[a > 170 && a < 290 ? 'h' : 'g']))
    }
    return i
  },
  Goblin: (_s, n, left) => goblin('Goblin', n, left),
  GoblinMarauder: (_s, n, left) => goblin('GoblinMarauder', n, left),
}
function goblin(id, n, left) {
  const m = M[id], i = blank(16, 16), dy = n === 1 ? -1 : 0, body = paint(blank(16, 16), id, rows(m.side))
  paint(i, id, left ? m.farL : m.farR, 0, dy); over(i, n === 3 ? nod(body, 1, 5) : body)
  return paint(i, id, left ? m.nearL : m.nearR, 0, dy)
}
/** Flames of the elemental's own body, frame by frame, over the face of `img`. */
const burn = (img, x0, x1, y0, y1, from, k) => { const src = copy(img); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (src[y][x]) { const p = dim(src[y + from][x] ?? src[y][x], k); img[y][x] = [p[0], Math.round(p[1] * 0.75), p[2], 255] } }
SIDE.FireElemental = (_s, n) => {
  const m = M.FireElemental
  return (async () => {
    const f = await frame('FireElemental', (n + 2) % 5), c = 8, i = f.map((r) => r.map((_, x) => r[Math.round((x - c) / m.squeeze + c)] ?? null))
    burn(i, 4, 11, 7, 13, 10, 0.8)
    return paint(i, 'FireElemental', [[7, 8, 'ddc'], [8, 8, 'dce'], [8, 11, 'b'], [9, 9, 'cfb'], [10, 9, 'dcb'], [11, 10, 'cb'], [12, 9, 'ccb']])
  })()
}

/** From behind: the mirrored front frame, with the face covered wherever that frame has moved it. */
const BACK = {
  Imp: (n) => BOB[n], Gorgon: (n) => (GORGON[n] ? 1 : 0), Golem: (n) => n, Viper: (n) => (n >= 4 && n <= 8 ? 1 : 0),
}
async function back(id, n, still) {
  if (id === 'Leech') return n === 2 || n === 3 ? over(copy(still), still, 0, -1, (_x, y) => y <= 6) : still
  const front = mirror(await frame(id, id === 'IceGolem' ? 0 : n)), i = copy(front)
  if (id === 'FireElemental') { burn(i, 4, 12, 7, 13, 10, 0.88); return i }
  paint(i, id, M[id].back, 0, BACK[id]?.(n) ?? 0)
  if (id === 'IronGolem') front.forEach((r, y) => r.forEach((p, x) => { if (y > 10 && p && p[0] > 34 && p[0] < 150 && p[0] > p[1] * 1.6) i[y][x] = p }))
  if (id.startsWith('Goblin') && n === 3) return nod(i, 1, 6)
  if (id === 'IceGolem' && n >= 6) { // no face to move from behind: the glint of the ice travels down instead
    const c = (n - 6) * 2.2; i.forEach((r, y) => r.forEach((p, x) => { const d = Math.abs(y + x * 0.5 - 4 - c); if (p && d < 1.6 && x > 3 && x < 14) r[x] = dim(p, d < 0.8 ? 1.4 : 1.2) }))
  }
  if (id === 'Boss_1' && n === 2) { for (let y = 0; y < 3; y++) i[y] = i[y].map(() => null); over(i, front, 0, 1, (_x, y) => y < 2) }
  return i
}

export async function loop(id) {
  const p = await poses(id), N = man[`monsters/${id}`].frames, out = { left: [], right: [], up: [] }
  for (let n = 0; n < N; n++) {
    out.right.push(await SIDE[id](p.right, n, false)); out.left.push(mirror(await SIDE[id](p.leftAsRight, n, true))); out.up.push(await back(id, n, p.up))
  }
  return out
}

export const toPng = (img) => { const [h, w] = [img.length, img[0].length], b = Buffer.alloc(w * h * 4); img.forEach((r, y) => r.forEach((q, x) => q && b.set(q, (y * w + x) * 4))); return sharp(b, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer() }
export const flat = async (w, h, layers, k) => sharp(await sharp({ create: { width: w, height: h, channels: 4, background: '#55566a' } }).composite(layers).png().toBuffer()).resize(Math.round(w * k), Math.round(h * k), { kernel: 'nearest' }).png().toBuffer()
if (isMain(import.meta.url)) {
  const ids = ['Bat', 'Imp', 'Gorgon', 'Viper', 'Leech', 'FireElemental', 'IronGolem', 'IceGolem', 'BlackKnight', 'Golem', 'Boss_1', 'Goblin', 'GoblinMarauder'], cells = []
  for (const id of ids) {
    const s = man[`monsters/${id}`], [w, h, N] = [s.frameWidth, s.frameHeight, s.frames], l = await loop(id), sheet = blank(w * N, h * 3)
    ;[l.left, l.right, l.up].forEach((fs, r) => fs.forEach((f, n) => over(sheet, f, n * w, r * h)))
    const png = await toPng(sheet); await sharp(png).toFile(`${ROOT}public/assets/monsters/${id}_turn.png`)
    const L = [{ input: await sharp(`${ROOT}public/${s.url}`).png().toBuffer(), v: true }], look = [], cols = Math.min(N, 11)
    for (let n = 0; n < cols; n++) { look.push({ input: await toPng(await frame(id, n)), left: n * (w + 2) + 1, top: 1 }); for (const [r, fs] of [l.left, l.right, l.up].entries()) look.push({ input: await toPng(fs[n]), left: n * (w + 2) + 1, top: (r + 1) * (h + 2) + 1 }) }
    await sharp(await flat(cols * (w + 2), 4 * (h + 2), look, Math.max(5, Math.floor(1300 / (cols * (w + 2)))) > 9 ? 9 : Math.max(5, Math.floor(1300 / (cols * (w + 2)))))).toFile(`${OUT}idle_${id}.png`)
    cells.push({ id, w, h, s, imgs: await Promise.all([[...Array(N).keys()].map((n) => frame(id, n)), l.left, l.right, l.up].map((fs) => Promise.all(fs.map(async (f) => toPng(await f))))) })
  }
  const at = (d, t) => { t %= d.reduce((a, b) => a + b); let n = 0; while (t >= d[n]) t -= d[n++]; return n }
  const step = 100, frames = [], [cw, ch, per] = [88, 38, 3]
  for (let t = 0; t < 5000; t += step) {
    const L = []
    cells.forEach((c, k) => c.imgs.forEach((fs, d) => L.push({ input: fs[at(c.s.durations, t)], left: (k % per) * cw + d * 21 + 2 + ((20 - c.w) >> 1), top: Math.floor(k / per) * ch + ch - c.h - 2 })))
    frames.push(await flat(per * cw, Math.ceil(cells.length / per) * ch, L, 3))
  }
  await sharp(frames, { join: { animated: true } }).gif({ delay: frames.map(() => step), loop: 0, dither: 0 }).toFile(`${OUT}idle_preview.gif`)
  console.log('ok', cells.length)
}
