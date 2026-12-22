// `<Image>_attack.png` of every monster but the goblin and the imp: rows down, left, right, up x 3 frames (wind-up, strike, recover).
// Frame: the monster's own plus m = half its height on both sides and on top. Coordinates below are those of its own frame.
//   node tools/sprites/gen-monster-attacks.mjs
import { man, OUT, ROOT, sharp } from './env.mjs'
import { frame, M, mirror, PAL } from './monster-parts.mjs'
import { blank, flat, loop, paint, rgb, rows, toPng } from './gen-monster-turns.mjs'
export const MS = {
  Bat: [90, 120, 90], BlackKnight: [130, 130, 110], Boss_1: [160, 160, 110], FireElemental: [130, 150, 110], GoblinMarauder: [100, 130, 90], Golem: [150, 150, 120],
  Gorgon: [120, 150, 100], IceGolem: [140, 160, 120], IronGolem: [140, 150, 110], Leech: [110, 130, 100], Viper: [120, 120, 100],
}
let w, h, m
const mk = (fn) => { const i = blank(w + 2 * m, h + m); fn(i); return i }
const dot = (i, x, y, c) => { const [a, b] = [Math.round(x) + m, Math.round(y) + m]; if (i[b] && a >= 0 && a < i[0].length) i[b][a] = typeof c === 'string' ? rgb(c) : c }
const st = (i, src, dx = 0, dy = 0, pick = () => true) => src.forEach((r, y) => r.forEach((p, x) => p && pick(x, y) && dot(i, x + dx, y + dy, p)))
const line = (i, x0, y0, x1, y1, c, t = 1) => { const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0)), flatter = Math.abs(x1 - x0) > Math.abs(y1 - y0)
  for (let k = 0; k <= n; k++) for (let j = 0; j < t; j++) { const o = j - (t - 1) / 2; dot(i, x0 + ((x1 - x0) * k) / n + (flatter ? 0 : o), y0 + ((y1 - y0) * k) / n + (flatter ? o : 0), Array.isArray(c) ? c[j] : c) } }
const glyph = (i, x, y, g, pal) => g.forEach((s, r) => [...s].forEach((c, k) => c !== '.' && dot(i, x + k, y + r, pal[c])))
const arc = (i, cx, cy, rx, ry, a0, a1, c) => { for (let a = a0; a <= a1; a += 2) dot(i, cx + Math.cos((a * Math.PI) / 180) * rx, cy + Math.sin((a * Math.PI) / 180) * ry, c) }
/** Crescent left by a swing: thin and dark at the start, thick and white at the end. */
const swing = (i, cx, cy, r, a0, a1) => { for (let k = 0; k <= 1; k += 0.006) { const a = ((a0 + (a1 - a0) * k) * Math.PI) / 180; for (let d = 0; d <= k * 2.4; d += 0.4) dot(i, cx + Math.cos(a) * (r - d), cy + Math.sin(a) * (r - d), k > 0.65 ? 'e6e6ee' : k > 0.3 ? 'a4a4b0' : '55555e') } }
/** Leans the rows above `foot` by up to `dx`; those above `head` move together. */
const lean = (i, src, dx, foot, head = 0, dy = 0) => src.forEach((r, y) => { const s = y >= foot ? 0 : y <= head ? dx : Math.round((dx * (foot - y)) / (foot - head)); r.forEach((p, x) => p && dot(i, x + s, y + (y < foot ? dy : 0), p)) })
/** Upper body down onto the feet. */
const crouch = (i, src, foot, dx = 0, by = 1) => { st(i, src, dx, 0, (_x, y) => y >= foot); st(i, src, dx, by, (_x, y) => y < foot) }
const lit = (img, k, r = 1) => img.map((l) => l.map((p) => p && [Math.min(255, Math.round(p[0] * k * r)), Math.min(255, Math.round(p[1] * k)), Math.min(255, Math.round(p[2] * k)), 255]))

const BITE = { W: 'f6f2ea', w: 'b9b0a4', r: 'c01818', d: '6e0c0c' }
const bite = (i, x, y) => glyph(i, x, y, ['rWWrWWr', '.WW.WW.', '.w...w.', '...r...', '.w.d.w.', '.WW.WW.', 'rWWrWWr'], BITE)
const drops = (i, x, y) => glyph(i, x, y, ['.r..r', '...d.', 'r....', '..r.d', '.d...'], BITE)

const DESIGN = {}
DESIGN.Bat = (F, l) => {
  const side = (f) => [
    mk((i) => st(i, f[5], -3, -2)),
    mk((i) => { st(i, f[1], 4, 2); bite(i, 17, 2) }),
    mk((i) => { st(i, f[2], 2, 0); drops(i, 18, 5) }),
  ]
  return { down: [mk((i) => st(i, F[5], 0, -3)), mk((i) => { st(i, F[2], 0, 2); bite(i, 3, 9) }), mk((i) => { st(i, F[3], 0, 0); drops(i, 5, 11) })], side,
    up: [mk((i) => st(i, l.up[5], 0, 1)), mk((i) => { bite(i, 5, -8); st(i, l.up[1], 0, -4) }), mk((i) => { drops(i, 6, -7); st(i, l.up[2], 0, -2) })] }
}

DESIGN.BlackKnight = (F, l) => {
  const P = PAL.BlackKnight, HEAD = ['.dedh', 'dhede', 'eehhh', 'ehede', 'dedej', '.ddh.']
  const T = (g) => [...g[0]].map((_, x) => g.map((r) => r[x]).join(''))
  /** Spiked mace gripped at (x, y): `to` is where the head goes. */
  const mace = (i, x, y, to, len = 4) => {
    const g = lighten(HEAD)
    if (to === 'up') { line(i, x, y, x, y - len, P.h); glyph(i, x - 2, y - len - 6, HEAD, g) }
    if (to === 'down') { line(i, x, y, x, y + len, P.h); glyph(i, x - 2, y + len + 1, [...HEAD].reverse(), g) }
    if (to === 'right') { line(i, x, y, x + len, y, P.h); glyph(i, x + len + 1, y - 2, T([...HEAD].reverse()), g) }
  }
  const lighten = () => Object.fromEntries(Object.entries(P).map(([k, v]) => [k, rgb(v).map((c, n) => (n < 3 ? Math.min(255, Math.round(c * 1.35)) : c))]))
  const steel = (p) => p && Math.abs(p[0] - p[2]) < 26 && p[0] > 0x3c
  const bare = (img, x0, x1) => img.map((r, y) => r.map((p, x) => (y >= 5 && x >= x0 && x <= x1 && (steel(p) || y < 11) ? null : p)))
  const hand = (i, x, y) => glyph(i, x - 1, y - 1, ['ig', 'ge'], P)
  const side = (_f, left) => {
    const b = paint(blank(18, 20), 'BlackKnight', rows(M.BlackKnight.side)); if (left) paint(b, 'BlackKnight', M.BlackKnight.nearL)
    return [
      mk((i) => { mace(i, 5, 3, 'up', 1); line(i, 6, 4, 9, 9, P.h); lean(i, b, -1, 17); line(i, 7, 9, 6, 5, P.e, 2); hand(i, 6, 4) }),
      mk((i) => { swing(i, 9, 10, 15, -100, -8); lean(i, b, 3, 17); line(i, 11, 10, 14, 11, P.e, 2); mace(i, 15, 11, 'right', 3); hand(i, 15, 11) }),
      mk((i) => { lean(i, b, 1, 17); line(i, 10, 11, 13, 13, P.e, 2); mace(i, 13, 14, 'right', 2); hand(i, 13, 14) }),
    ]
  }
  const f = bare(F[0], 0, 4), u = bare(l.up[0], 13, 17)
  return { side,
    down: [mk((i) => { st(i, f); mace(i, 2, 5, 'up', 2); line(i, 3, 11, 2, 6, P.e, 2); hand(i, 2, 6) }),
      mk((i) => { crouch(i, f, 17); swing(i, 9, 5, 12, 200, 85); line(i, 4, 11, 6, 11, P.e, 2); mace(i, 7, 11, 'down', 1); hand(i, 7, 11) }),
      mk((i) => { crouch(i, f, 17); mace(i, 4, 12, 'down', 0); hand(i, 4, 12) })],
    up: [mk((i) => { mace(i, 16, 11, 'up', 3); st(i, u); line(i, 13, 11, 16, 11, P.e, 2); hand(i, 16, 11) }),
      mk((i) => { swing(i, 9, 4, 13, 10, -95); mace(i, 9, 1, 'up', 1); line(i, 13, 8, 10, 0, P.e, 2); st(i, u, 0, -1) }),
      mk((i) => { mace(i, 5, 2, 'up', 1); st(i, u) })] }
}

DESIGN.Boss_1 = (F, l) => {
  const R = ['7a0a0a', 'ff1c1c', 'ff8a5c', 'fff4dc', 'ff8a5c', 'ff1c1c', '7a0a0a']
  const spark = (i, pts) => pts.forEach(([x, y]) => { dot(i, x, y, 'ff8a5c'); dot(i, x + 1, y, 'ff1c1c') })
  const side = (f) => [
    mk((i) => { st(i, f[2], -2, 0); spark(i, [[20, 7], [23, 10], [21, 15], [25, 13], [24, 5]]) }),
    mk((i) => { st(i, f[0], 1, 0); line(i, 18, 11, 29, 11, R, 7); glyph(i, 17, 9, ['.r', 'rW', 'WW', 'rW', '.r'], { r: 'ff8a5c', W: 'fff4dc' }) }),
    mk((i) => { st(i, f[0]); line(i, 20, 11, 29, 11, ['7a0a0a', 'ff1c1c', '7a0a0a'], 3) }),
  ]
  const burst = (i, k) => { for (let y = 11; y < 20; y++) { const half = k + (y - 11) * 0.35; for (let x = -Math.ceil(half); x <= Math.ceil(half); x++) { const d = Math.abs(x) / half; if (d <= 1.05) dot(i, 10.5 + x, y, d < 0.3 ? 'fff4dc' : d < 0.6 ? 'ff8a5c' : d < 0.9 ? 'ff1c1c' : '7a0a0a') } } }
  return { side,
    down: [mk((i) => { st(i, F[2], 0, -1); spark(i, [[4, 15], [15, 16], [9, 17], [2, 6], [17, 5]]) }), mk((i) => { st(i, F[0]); burst(i, 3) }), mk((i) => { st(i, F[0]); burst(i, 1) })],
    up: [mk((i) => { st(i, l.up[2]); spark(i, [[4, -3], [13, -4], [9, -7]]) }), mk((i) => { line(i, 9, 6, 9, -10, R, 7); st(i, l.up[0]) }), mk((i) => { line(i, 9, 6, 9, -10, ['7a0a0a', 'ff1c1c', '7a0a0a'], 3); st(i, l.up[0]) })] }
}

DESIGN.FireElemental = (F, l) => {
  const RAMP = ['fff3b0', 'fbc727', 'f8ac01', 'e99003', 'c65a01', 'a73201', '7e1602']
  /** A ball of fire with a ragged tail towards (tx, ty). */
  const ball = (i, cx, cy, r, tx, ty, seed) => {
    for (let y = -r * 2.4; y <= r * 2.4; y++) for (let x = -r * 2.4; x <= r * 2.4; x++) {
      const along = (x * tx + y * ty) / r, n = Math.abs(Math.sin((Math.floor(x / 2) * 12.9 + Math.floor(y / 2) * 78.2 + seed) * 43.7)) * 0.26
      const d = Math.hypot(x, y) / r / (along > 0 ? 1 + along * 0.55 : 1) + n * (along > 0 ? 1.1 : 0.5)
      if (d < 1.05) dot(i, cx + x, cy + y, RAMP[Math.min(6, Math.floor(Math.max(0, d) * 6.6))])
    }
  }
  const embers = (i, x, y) => glyph(i, x, y, ['..k....e', '.....k..', 'e..m....', '......e.', '.k..e...', '...k...m', 'e.....k.', '..e.k...'], { k: 'e99003', e: 'a73201', m: 'fbc727' })
  const side = (f) => [
    mk((i) => { lean(i, lit(f[1], 1.2), -4, 30); ball(i, 16, 17, 4.5, 0, -1, 1) }),
    mk((i) => { lean(i, f[3], 4, 30); ball(i, 25, 18, 8, -1, 0, 5) }),
    mk((i) => { lean(i, f[4], 2, 30); embers(i, 21, 13) }),
  ]
  return { side,
    down: [mk((i) => { st(i, lit(F[1], 1.2), 0, -2, (_x, y) => y < 31); st(i, F[1], 0, 0, (_x, y) => y >= 29); ball(i, 8, 18, 4.5, 0, -1, 1) }), mk((i) => { crouch(i, lit(F[3], 0.8), 30, 0, 2); ball(i, 8, 25, 8, 0, -1, 5) }), mk((i) => { st(i, F[4]); embers(i, 0, 25); embers(i, 9, 24) })],
    up: [mk((i) => { ball(i, 8, -3, 4.5, 0, 1, 1); crouch(i, lit(l.up[1], 1.2), 30, 0, 2) }), mk((i) => { ball(i, 8, -8, 8, 0, 1, 5); st(i, l.up[3], 0, 0) }), mk((i) => { embers(i, 5, -13); st(i, l.up[4]) })] }
}

DESIGN.GoblinMarauder = (F, l) => {
  const S = { c: '3d2c10', h: '8a8a90', k: 'd4d4da', W: 'ffffff', g: '4c7e34', j: '6da048' }
  const id = 'GoblinMarauder', noSpear = (r) => (r ?? []).filter(([, x, s]) => !(x === 15 && s.length === 1))
  const across = (i, tip, y) => { line(i, tip - 14, y, tip - 3, y, S.c); glyph(i, tip - 3, y - 1, ['.h..', 'hkkW', '.h..'], S) }
  const fist = (i, x, y) => glyph(i, x, y, ['gj', 'jg'], S)
  const wind = (i, x, y, n) => { for (let k = 0; k < n; k++) dot(i, x + k, y, k > n * 0.6 ? 'e6e6ee' : '8c8c98') }
  const side = (_f, left) => {
    const b = paint(paint(blank(16, 16), id, left ? M[id].farL : []), id, rows(M[id].side)); if (!left) paint(b, id, noSpear(M[id].nearR))
    return [
      mk((i) => { lean(i, b, -2, 13); across(i, 13, 9); fist(i, 4, 9); fist(i, 8, 9) }),
      mk((i) => { lean(i, b, 3, 13); wind(i, 12, 6, 9); wind(i, 11, 12, 8); across(i, 22, 9); fist(i, 10, 9); fist(i, 14, 9) }),
      mk((i) => { lean(i, b, 1, 13); across(i, 18, 9); fist(i, 7, 9); fist(i, 11, 9) }),
    ]
  }
  const cut = (img, col) => img.map((r) => r.map((p, x) => (x === col && p && Math.abs(p[1] - p[0]) < 24 ? null : p)))
  const f = cut(F[0], 14), u = cut(l.up[0], 1)
  const tall = (i, x, tip, len, down) => { const s = down ? -1 : 1; line(i, x, tip + 3 * s, x, tip + len * s, S.c); glyph(i, x - 1, down ? tip - 3 : tip, down ? ['.h.', 'hkh', '.k.', '.W.'] : ['.W.', '.k.', 'hkh', '.h.'], S) }
  return { side,
    down: [mk((i) => { st(i, f, 0, -1, (_x, y) => y < 13); st(i, f, 0, 0, (_x, y) => y >= 12); tall(i, 13, 7, 14, true); fist(i, 12, 3) }), mk((i) => { crouch(i, f, 13); dot(i, 6, 11, '8c8c98'); dot(i, 6, 12, 'e6e6ee'); dot(i, 10, 11, '8c8c98'); dot(i, 10, 12, 'e6e6ee'); tall(i, 8, 15, 9, true); fist(i, 8, 7) }), mk((i) => { st(i, f); tall(i, 11, 13, 11, true); fist(i, 11, 6) })],
    up: [mk((i) => { tall(i, 2, -1, 14, false); crouch(i, u, 13); fist(i, 1, 9) }), mk((i) => { tall(i, 5, -8, 14, false); for (const x of [3, 7]) { dot(i, x, -3, 'e6e6ee'); dot(i, x, -2, '8c8c98'); dot(i, x, -1, '8c8c98') } st(i, u, 0, -1, (_x, y) => y < 14); st(i, u, 0, 0, (_x, y) => y >= 13) }), mk((i) => { tall(i, 3, -4, 14, false); st(i, u); fist(i, 2, 8) })] }
}

DESIGN.Golem = (F, l) => {
  const P = PAL.Golem, FIST = ['jklkh', 'kmllj', 'lkjkg', 'jcgch', 'gcecg']
  const fist = (i, x, y) => { for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) glyph(i, x + a, y + b, FIST.map((s) => s.replace(/[^.]/g, 'b')), P); glyph(i, x, y, FIST, P) }
  const arm = (i, x0, y0, x1, y1) => line(i, x0, y0, x1, y1, [P.j, P.h, P.g, P.c], 4)
  const dust = (i, x, y, dir) => glyph(i, x, y, dir ? ['..k...', '.....m', 'k..j..', '..m..k', 'jkjmjj'] : ['...k..', 'm.....', '..j..k', 'k..m..', 'jjmjkj'], { k: 'b7a58c', m: 'd8c9b2', j: '7d6a52' })
  const side = (f) => [
    mk((i) => { arm(i, 5, 7, 3, -1); fist(i, 1, -6); lean(i, f[0], -1, 13) }),
    mk((i) => { lean(i, f[0], 3, 13); arm(i, 9, 7, 16, 11); dust(i, 17, 6, 1); fist(i, 15, 11); dust(i, 19, 11, 1) }),
    mk((i) => { lean(i, f[0], 1, 13); arm(i, 8, 7, 13, 11); fist(i, 12, 10); dust(i, 18, 9, 1) }),
  ]
  return { side,
    down: [mk((i) => { arm(i, 2, 6, 1, -1); arm(i, 13, 6, 14, -1); st(i, F[0]); fist(i, -1, -5); fist(i, 12, -5) }), mk((i) => { st(i, F[1]); dust(i, -4, 11, 0); dust(i, 14, 11, 1); arm(i, 3, 6, 4, 10); arm(i, 12, 6, 11, 10); fist(i, 2, 11); fist(i, 9, 11) }), mk((i) => { st(i, F[1]); fist(i, 1, 10); fist(i, 10, 10); dust(i, -5, 9, 0); dust(i, 15, 9, 1) })],
    up: [mk((i) => { crouch(i, l.up[0], 14) }), mk((i) => { dust(i, -1, -8, 0); dust(i, 11, -8, 1); arm(i, 3, 5, 4, -2); arm(i, 12, 5, 11, -2); fist(i, 2, -6); fist(i, 9, -6); st(i, l.up[0], 0, 0) }), mk((i) => { fist(i, 1, -3); fist(i, 10, -3); st(i, l.up[0]) })] }
}

DESIGN.Gorgon = (F, l) => {
  const S = { g: '2f6b2c', G: '5fa23c', d: '12340f', y: 'ffe43c', r: 'c8203c' }
  /** A snake from (x0, y0) biting at (x1, y1). */
  const snake = (i, x0, y0, x1, y1, bend) => {
    const n = 40, [vx, vy] = [x1 - x0, y1 - y0], len = Math.hypot(vx, vy)
    const at = (k) => { const s = Math.sin(k * Math.PI * 2) * bend; return [x0 + vx * k - (vy / len) * s, y0 + vy * k + (vx / len) * s] }
    for (let k = 0; k <= n; k++) { const [x, y] = at(k / n); dot(i, x, y + 1, S.d); dot(i, x + (Math.abs(vy) > Math.abs(vx) ? 1 : 0), y, S.g) }
    for (let k = 0; k <= n; k++) { const [x, y] = at(k / n); dot(i, x, y, k % 8 < 4 ? S.G : S.g) }
    const [ux, uy] = [vx / len, vy / len], q = Math.abs(ux) > Math.abs(uy)
    for (const [a, b, c] of q ? [[0, -1, S.G], [0, 0, S.G], [0, 1, S.g], [-1, -1, S.G], [-1, 0, S.y], [1, 0, S.r], [2, 0, S.r]] : [[-1, 0, S.G], [0, 0, S.G], [1, 0, S.g], [-1, -1, S.y], [1, -1, S.y], [0, -1, S.G], [0, 1, S.r], [0, 2, S.r]]) dot(i, x1 + a * (q ? Math.sign(ux) : 1), y1 + b * (q ? 1 : Math.sign(uy)), c)
  }
  const side = (f) => [
    mk((i) => lean(i, f[1], -2, 11)),
    mk((i) => { snake(i, 8, 2, 19, -2, 1.4); lean(i, f[8], 1, 11); snake(i, 10, 3, 21, 3, -1.3); snake(i, 9, 9, 20, 10, 1.4) }),
    mk((i) => { snake(i, 8, 2, 16, -1, 1.2); lean(i, f[7], 0, 11); snake(i, 10, 3, 17, 3, -1) }),
  ]
  return { side,
    down: [mk((i) => st(i, F[2], 0, -1)), mk((i) => { st(i, F[8]); snake(i, 3, 3, -4, 10, 1.4); snake(i, 12, 3, 19, 10, -1.4); snake(i, 3, 6, 2, 13, 1); snake(i, 12, 6, 13, 13, -1) }), mk((i) => { st(i, F[7]); snake(i, 3, 3, -2, 8, 1); snake(i, 12, 3, 17, 8, -1) })],
    up: [mk((i) => st(i, l.up[2])), mk((i) => { for (const [a, b, c, d, e] of [[3, 3, 1, -5, 1.2], [6, 2, 6, -6, -1.3], [10, 2, 11, -6, 1.3], [13, 3, 15, -4, -1.2]]) snake(i, a, b, c, d, e); st(i, l.up[8]) }), mk((i) => { for (const [a, b, c, d] of [[6, 2, 5, -3], [10, 2, 11, -3]]) snake(i, a, b, c, d, 1); st(i, l.up[7]) })] }
}

DESIGN.IceGolem = (F, l) => {
  /** Ice spike `t` tall standing on `y`, tilted `tilt` px towards its tip. */
  const spike = (i, x, y, half, t, tilt = 0) => { for (let k = 0; k <= t; k++) { const c = x + (tilt * k) / t, r = half * (1 - k / t); for (let a = Math.round(c - r); a <= Math.round(c + r); a++) dot(i, a, y - k, a === Math.round(c + r) && r > 0.6 ? '0f5f9c' : k === t || a < c - r * 0.2 ? 'e4fbff' : a <= c + r * 0.3 ? '8fdcff' : '3aa4e4') } }
  const shards = (i, x, y) => glyph(i, x, y, ['..W....b', '.b...W..', '......b.', 'W..b....', '...W..b.', '.b....W.'], { W: 'e4fbff', b: '3aa4e4' })
  const side = (f) => [
    mk((i) => lean(i, f[6], -3, 19)),
    mk((i) => { spike(i, 24, 21, 2, 16, 2); lean(i, f[9], 2, 19); spike(i, 19, 21, 2, 12, 2); spike(i, 22, 21, 2, 8, 2); spike(i, 16, 21, 1.5, 6, 1) }),
    mk((i) => { lean(i, f[10], 1, 19); spike(i, 19, 21, 2, 6, 1); spike(i, 24, 21, 2, 7, 1); shards(i, 18, 7) }),
  ]
  return { side,
    down: [mk((i) => { st(i, F[6], 0, -2, (_x, y) => y < 19); st(i, F[6], 0, 0, (_x, y) => y >= 17) }), mk((i) => { crouch(i, F[9], 19, 0, 1); spike(i, -2, 20, 2, 9, -2); spike(i, 17, 20, 2, 9, 2); spike(i, 3, 21, 2, 7, -1); spike(i, 12, 21, 2, 7, 1); spike(i, 8, 21, 2, 9) }), mk((i) => { st(i, F[10]); spike(i, 3, 21, 2, 4); spike(i, 12, 21, 2, 4); spike(i, 8, 21, 2, 5); shards(i, 4, 12) })],
    up: [mk((i) => crouch(i, l.up[6], 19)), mk((i) => { spike(i, 5, 4, 2, 10, -3); spike(i, 14, 4, 2, 10, 2); spike(i, 8, 4, 2, 13, -1); spike(i, 11, 4, 2, 14, 1); st(i, l.up[9]) }), mk((i) => { spike(i, 7, 3, 2, 6); spike(i, 12, 3, 2, 7); shards(i, 6, -10); st(i, l.up[10]) })] }
}

DESIGN.IronGolem = (F, l) => {
  const wave = (i, cx, cy, rs, a0, a1, sq = 1) => rs.forEach(([r, c]) => { arc(i, cx, cy, r, r * sq, a0, a1, c); arc(i, cx, cy, r - 1, (r - 1) * sq, a0 + 6, a1 - 6, '7a0a06') })
  const core = (i, x, y, big) => glyph(i, x - 2, y - 2, big ? ['.rrr.', 'roWor', 'rWWWr', 'roWor', '.rrr.'] : ['.....', '..r..', '.rWr.', '..r..'], { r: 'ff1a10', o: 'ff8a5c', W: 'fff4dc' })
  const side = (f) => [
    mk((i) => { lean(i, f[4], -2, 20); core(i, 12, 17) }),
    mk((i) => { lean(i, f[6], 2, 20); wave(i, 10, 15, [[9, 'ff8a5c'], [13, 'ff1a10'], [17, 'd01410']], -48, 48); core(i, 14, 16, true) }),
    mk((i) => { lean(i, f[6], 1, 20); wave(i, 10, 15, [[17, '9a100c']], -40, 40); core(i, 13, 17) }),
  ]
  return { side,
    down: [mk((i) => { st(i, F[4], 0, -1, (_x, y) => y < 20); st(i, F[4], 0, 0, (_x, y) => y >= 19); core(i, 8, 18) }), mk((i) => { st(i, F[6]); wave(i, 8, 14, [[6, 'ff8a5c'], [11, 'ff1a10'], [16, 'd01410']], 15, 165, 0.5); core(i, 8, 16, true) }), mk((i) => { st(i, F[6]); wave(i, 8, 14, [[16, '9a100c']], 20, 160, 0.5); core(i, 8, 18) })],
    up: [mk((i) => crouch(i, l.up[4], 20)), mk((i) => { wave(i, 8, 5, [[8, 'ff8a5c'], [12, 'ff1a10'], [16, 'd01410']], -145, -35); st(i, l.up[6]) }), mk((i) => { wave(i, 8, 5, [[16, '9a100c']], -130, -50); st(i, l.up[6]) })] }
}

DESIGN.Leech = (F, l) => {
  const wide = (i, src, from, add, dx = 0) => { const W = src[0].length; for (let x = 0; x < W + add; x++) { const sx = x < from ? x : x < from + add * 2 ? from + Math.floor((x - from) / 2) : x - add; src.forEach((r, y) => r[sx] && dot(i, x + dx, y, r[sx])) } }
  const tall = (i, src, from, add) => { for (let y = -add; y < src.length; y++) { const sy = y >= from ? y : y >= from - add * 2 ? from - Math.ceil((from - y) / 2) : y + add; src[sy]?.forEach((p, x) => p && dot(i, x, y, p)) } }
  const side = (f) => [
    mk((i) => st(i, f[2], -3, 0)),
    mk((i) => { wide(i, f[0], 5, 4, 0); bite(i, 19, 10) }),
    mk((i) => { wide(i, f[0], 5, 1, 0); drops(i, 20, 10) }),
  ]
  return { side,
    down: [mk((i) => st(i, F[2], 1, -2)), mk((i) => { crouch(i, F[0], 13, -1, 2); bite(i, 0, 11) }), mk((i) => { st(i, F[0]); drops(i, 2, 13) })],
    up: [mk((i) => crouch(i, l.up[0], 13)), mk((i) => { bite(i, 5, -8); tall(i, l.up[0], 11, 4) }), mk((i) => { drops(i, 6, -5); tall(i, l.up[0], 11, 1) })] }
}

DESIGN.Viper = (F, l) => {
  const J = { a: '010e04', f: '038731', r: 'bd2e2e', d: '5a0c14', W: 'fbf7e6', v: '9be04a' }
  const side = (f) => [
    mk((i) => lean(i, f[5], -4, 19, 10)),
    mk((i) => { lean(i, f[5], 8, 19, 9); glyph(i, 20, 7, ['aaaaaaa', 'drrrWra', 'ddrrWa.', 'afrra..', 'aaffrW.', '..afffa', '...aaa.'], J); glyph(i, 27, 10, ['v.', '.v', 'v.'], J) }),
    mk((i) => { lean(i, f[0], 3, 19, 9); glyph(i, 23, 9, ['.v.', 'v..', '..v'], J) }),
  ]
  const head = (_x, y) => y <= 11
  return { side,
    down: [mk((i) => { st(i, F[0], 0, 0, (x, y) => !head(x, y)); st(i, F[0], 0, -3, (_x, y) => y <= 14) }),
      mk((i) => { st(i, F[5], 0, 0, (x, y) => !head(x, y)); for (const d of [2, 5, 8]) st(i, F[5], 0, d, (_x, y) => y >= 1 && y <= 11); glyph(i, 4, 18, ['aWrrrWa', 'aWdddWa', '.arrra.', '..aaa..'], J); dot(i, 3, 22, J.v); dot(i, 11, 21, J.v) }),
      mk((i) => { st(i, F[0], 0, 0, (x, y) => !head(x, y)); for (const d of [1, 3]) st(i, F[0], 0, d, head) })],
    up: [mk((i) => crouch(i, l.up[0], 13, 0, 2)), mk((i) => { glyph(i, 6, -12, ['v.....v', '.W...W.', '.WrrrW.', 'arrrrra'], J); for (const d of [0, -2, -4, -6, -8]) st(i, l.up[0], 0, d, (_x, y) => y <= 12); st(i, l.up[0], 0, 0, (_x, y) => y > 12) }), mk((i) => { for (const d of [0, -2, -3]) st(i, l.up[0], 0, d, (_x, y) => y <= 12); st(i, l.up[0], 0, 0, (_x, y) => y > 12) })] }
}

const cells = []
for (const id of Object.keys(MS)) {
  const s = man[`monsters/${id}`]; [w, h] = [s.frameWidth, s.frameHeight]; m = Math.ceil(h / 2)
  const F = await Promise.all([...Array(s.frames).keys()].map((n) => frame(id, n))), l = await loop(id), d = DESIGN[id](F, l)
  const all = [d.down, d.side(l.left.map(mirror), true).map(mirror), d.side(l.right, false), d.up], [W, H] = [w + 2 * m, h + m], sheet = blank(W * 3, H * 4)
  all.forEach((fs, r) => fs.forEach((f, n) => f.forEach((q, y) => q.forEach((p, x) => { if (p) sheet[r * H + y][n * W + x] = p }))))
  const png = await toPng(sheet); await sharp(png).toFile(`${ROOT}public/assets/monsters/${id}_attack.png`)
  // one line per frame, one column per direction
  const L = []; for (let r = 0; r < 4; r++) for (let n = 0; n < 3; n++) L.push({ input: await toPng(all[r][n]), left: r * (W + 2) + 1, top: n * (H + 2) + 1 })
  await sharp(await flat(4 * (W + 2), 3 * (H + 2), L, Math.floor(1000 / (4 * (W + 2))))).toFile(`${OUT}hit_${id}.png`)
  const idle = [F[0], l.left[0], l.right[0], l.up[0]].map((f) => mk((i) => st(i, f)))
  cells.push({ W, H, ms: MS[id], imgs: await Promise.all(all.map((fs, r) => Promise.all([...fs, idle[r]].map(toPng)))) })
}
const [cw, ch, per] = [212, 54, 2], frames = [], step = 50
for (let t = 0; t < 1100; t += step) {
  const L = []
  cells.forEach((c, k) => { let u = t, n = 0; while (n < 3 && u >= c.ms[n]) u -= c.ms[n++]; c.imgs.forEach((fs, r) => L.push({ input: fs[n], left: (k % per) * cw + r * 53 + ((53 - c.W) >> 1), top: Math.floor(k / per) * ch + ch - c.H - 1 })) })
  frames.push(await flat(per * cw, Math.ceil(cells.length / per) * ch, L, 2))
}
await sharp(frames, { join: { animated: true } }).gif({ delay: frames.map(() => step), loop: 0, dither: 0 }).toFile(`${OUT}strikes_preview.gif`)
console.log('ok', cells.length)
