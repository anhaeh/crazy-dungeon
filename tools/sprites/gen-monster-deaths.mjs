// `<Image>_death.gif` of the monsters without an original one. Front-facing, one row; same frame margins as the attacks (feet at the bottom centre).
//   node tools/sprites/gen-monster-deaths.mjs && npm run assets
import { man, OUT, ROOT, sharp } from './env.mjs'
import { frame, PAL } from './monster-parts.mjs'
import { blank, flat, rgb, toPng } from './gen-monster-turns.mjs'
let w, h, m
const mk = (fn) => { const i = blank(w + 2 * m, h + m); fn(i); return i }
const dot = (i, x, y, c) => { const [a, b] = [Math.round(x) + m, Math.round(y) + m]; if (i[b] && a >= 0 && a < i[0].length) i[b][a] = typeof c === 'string' ? rgb(c) : c }
const st = (i, src, dx = 0, dy = 0, pick = () => true) => src.forEach((r, y) => r.forEach((p, x) => p && pick(x, y) && dot(i, x + dx, y + dy, p)))
const line = (i, x0, y0, x1, y1, c, t = 1) => { const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2, wide = Math.abs(x1 - x0) > Math.abs(y1 - y0)
  for (let k = 0; k <= n; k++) for (let j = 0; j < t; j++) { const o = j - (t - 1) / 2; dot(i, x0 + ((x1 - x0) * k) / n + (wide ? 0 : o), y0 + ((y1 - y0) * k) / n + (wide ? o : 0), Array.isArray(c) ? c[j] : c) } }
const glyph = (i, x, y, g, pal) => g.forEach((s, r) => [...s].forEach((c, k) => c !== '.' && pal[c] && dot(i, x + k, y + r, pal[c])))
const map = (img, f) => img.map((r, y) => r.map((p, x) => p && f(p, x, y)))
const tone = (img, r, g = r, b = r) => map(img, (p) => [p[0] * r, p[1] * g, p[2] * b].map((v) => Math.min(255, Math.round(v))).concat(255))
const cut = (img, pick) => img.map((r, y) => r.map((p, x) => (p && pick(x, y, p) ? p : null)))
const isRed = (p) => p[0] > 170 && p[1] < 90 && p[2] < 60
const blind = (img, c = '1a0c0a') => map(img, (p) => (isRed(p) ? rgb(c) : p))
/** `src` scaled about its feet, turned `deg` clockwise about its middle, with that middle at (cx, cy). */
const place = (i, src, cx, cy, deg = 0, kx = 1, ky = kx) => {
  const [sw, sh] = [src[0].length, src.length], a = (deg * Math.PI) / 180, [c, s] = [Math.cos(a), Math.sin(a)]
  for (let y = -m; y < h; y++) for (let x = -m; x < w + m; x++) {
    const [ux, uy] = [x - cx, y - cy], sx = Math.round((ux * c + uy * s) / kx + (sw - 1) / 2), sy = Math.round((-ux * s + uy * c) / ky + (sh - 1) / 2)
    const p = src[sy]?.[sx]; if (p) dot(i, x, y, p)
  }
}
const crop = (img) => { const ys = img.flatMap((r, y) => (r.some(Boolean) ? [y] : [])), xs = img[0].flatMap((_, x) => (img.some((r) => r[x]) ? [x] : [])); return img.slice(ys[0], ys.at(-1) + 1).map((r) => r.slice(xs[0], xs.at(-1) + 1)) }
/** `src` standing on the floor, squashed to `ky` of its height and `kx` of its width. */
const squash = (i, src, kx, ky, dx = 0) => { const s = crop(src); place(i, s, (w - 1) / 2 + dx, h - 0.5 - (s.length * ky) / 2, 0, kx, ky) }
const pool = (i, cx, rx, ry, c, light) => { for (let y = -ry; y <= 0; y++) for (let x = -rx; x <= rx; x++) { const d = Math.hypot(x / (rx + 0.3), y / (ry + 0.6)); if (d < 1) dot(i, cx + x, h - 1 + y, light && d < 0.55 && y < 0 ? light : c) } }
/** Drops thrown from (cx, cy) at time `t`; they stay where they land. */
const spray = (i, cx, cy, t, vs, cols, g = 0.9) => vs.forEach(([vx, vy, s = 1], n) => { const x = cx + vx * t, y = Math.min(h - s, cy + vy * t + g * t * t); for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) dot(i, x + a, y + b, cols[(n + a + b) % cols.length]) })
const smoke = (i, x, y, r, c) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.hypot(a, b) < r + 0.3) { const up = r > 1 && a + b < -r * 0.6; dot(i, x + a, y + b, up ? rgb(c).map((v, n) => (n < 3 ? Math.min(255, v + 34) : v)) : c) }
  if (r > 1) { dot(i, x + r + 1, y - 1, c); dot(i, x - r, y + r, c); dot(i, x + r, y - r, c) } }
/** Breaks `img` into the pieces nearest to each seed and throws them; time `t` in frames. */
const shatter = (i, img, seeds, t, edge) => {
  const own = (x, y) => { let b = [1e9, 0]; seeds.forEach(([sx, sy], n) => { const d = (x - sx) ** 2 + (y - sy) ** 2; if (d < b[0]) b = [d, n] }); return b[1] }
  const parts = seeds.map(() => []); img.forEach((r, y) => r.forEach((p, x) => p && parts[own(x, y)].push([x, y, p])))
  parts.map((ps, n) => [ps, n]).sort((a, b) => seeds[a[1]][1] - seeds[b[1]][1]).forEach(([ps, n]) => {
    if (!ps.length) return
    const [, , vx, vy] = seeds[n], low = Math.max(...ps.map((q) => q[1])), land = h - 1 - low, set = new Set(ps.map(([x, y]) => `${x},${y}`))
    let dy = vy * t + 1.1 * t * t, tt = t; if (dy > land) { tt = Math.min(t, (-vy + Math.sqrt(vy * vy + 4.4 * Math.max(0, land))) / 2.2); dy = land }
    for (const [x, y, p] of ps) dot(i, x + vx * tt, y + dy, edge && !set.has(`${x},${y - 1}`) ? edge : p)
  })
}
const BLOOD = ['c01818', '8e1010', 'e03024'], GREEN = ['18c818', '0c8a14', '5cf048']

const DESIGN = {
  Bat(F) {
    const dead = blind(F[0], '2a0a06'), up = crop(F[5]), open = crop(F[3]), shut = crop(F[0]), out = crop(blind(F[3], '5a1408'))
    const vs = [[-1.6, -1.4], [1.4, -1.8], [0.5, -2.2], [-0.7, -1], [2, -0.8]]
    return [[
      mk((i) => { place(i, up, 7.5, 3); spray(i, 7, 5, 1, vs, BLOOD) }),
      mk((i) => { place(i, open, 8, 3, 50); spray(i, 7, 5, 2, vs, BLOOD) }),
      mk((i) => { place(i, shut, 8, 5, 115); spray(i, 7, 5, 3, vs, BLOOD) }),
      mk((i) => { place(i, crop(dead), 7.5, 9, 180); spray(i, 7, 5, 4, vs, BLOOD) }),
      mk((i) => { pool(i, 7.5, 4, 1, BLOOD[1]); place(i, out, 7.5, 12.5, 180, 1, 0.75); spray(i, 7, 14, 1, [[-3, -2], [3, -2], [-5, -1], [5, -1]], BLOOD) }),
      mk((i) => { pool(i, 7.5, 7, 1, BLOOD[1], BLOOD[0]); place(i, out, 7.5, 12, 180, 1, 0.75) }),
      mk((i) => { pool(i, 7.5, 9, 2, BLOOD[1], BLOOD[0]); place(i, out, 7.5, 13, 180, 1.05, 0.6) }),
    ], [90, 80, 80, 80, 90, 120, 200]]
  },

  BlackKnight(F) {
    const isMace = (x, y) => x <= 4 && y >= 5 && y <= 12, isHelm = (x, y) => y <= 9 && !isMace(x, y), isShield = (x, y) => x >= 10 && y >= 10
    const helm = crop(cut(F[0], isHelm)), dark = crop(cut(blind(F[2]), isHelm)), mace = crop(tone(cut(F[0], (x, y, p) => isMace(x, y) && p[2] > 0x2c), 1.25)), shield = crop(tone(cut(F[6], isShield), 1.25))
    const body = (i, dy, dark) => st(i, dark ? tone(F[0], 0.8) : F[0], 0, dy, (x, y) => !isHelm(x, y) && !isMace(x, y) && (y >= 10) && !(isShield(x, y) && dy))
    const legs = (i, dy) => body(i, dy, dy > 5), soul = (i, x, y, r) => { smoke(i, x, y, r, '3a3350'); if (r > 1) smoke(i, x, y, r - 1, '6a5f8c') }
    return [[
      mk((i) => { st(i, F[2], 1, 0) }),
      mk((i) => { legs(i, 2); place(i, shield, 14, 14); place(i, helm, 9, 6.5, 8); place(i, mace, 1, 9, -35) }),
      mk((i) => { legs(i, 4); place(i, shield, 16, 14, 25); place(i, helm, 9, 8.5, -8); place(i, mace, -2, 13, -70) }),
      mk((i) => { legs(i, 6); place(i, shield, 18, 16, 70, 1, 0.9); place(i, dark, 9, 11, 10); place(i, mace, -3, 17, -90); soul(i, 9, 6, 1) }),
      mk((i) => { legs(i, 7); place(i, shield, 18.5, 17.5, 90, 0.7, 1); place(i, mace, -3, 17, -90); place(i, dark, 9, 14, -14); soul(i, 8, 5, 2); soul(i, 11, 8, 1) }),
      mk((i) => { legs(i, 8); place(i, shield, 18.5, 17.5, 90, 0.7, 1); place(i, mace, -3, 17, -90); place(i, dark, 8.5, 14.5, -28); soul(i, 10, 1, 2); soul(i, 7, 5, 1) }),
      mk((i) => { legs(i, 8); place(i, shield, 18.5, 17.5, 90, 0.7, 1); place(i, mace, -3, 17, -90); place(i, dark, 8.5, 14.5, -28); soul(i, 8, -4, 1) }),
    ], [130, 110, 100, 100, 120, 120, 200]]
  },

  Boss_1(F) {
    const P = PAL.Boss_1, EYE = ['..kkk..', '.kfffk.', 'kfbbfkk', 'kfaafkk', 'kfaafkk', '.kfffk.', '..kkk..'], DULL = ['.eeeee.', 'eeeeeee', 'cccccck', 'kbaabkk', 'kbaabkk', '.kbbbk.', '..kkk..']
    const SLIME = [P.e, P.c, '62cc22'], ball = crop(F[0])
    const veins = (i, k) => { for (const [a, b, c, d] of [[5, 9, 2, 6], [5, 13, 2, 15], [15, 8, 18, 5], [15, 14, 17, 17], [10, 7, 9, 4], [11, 15, 12, 18]]) { const [x, y] = [9.5 + (a - 9.5) * k, 10 + (b - 10) * k], [u, v] = [9.5 + (c - 9.5) * k, 10 + (d - 10) * k]; line(i, x, y, (x + u) / 2 + 1, (y + v) / 2, 'c01818'); line(i, (x + u) / 2 + 1, (y + v) / 2, u, v, '8e1010') } }
    const vs = [[-3.4, -2.6, 3], [3.2, -2.8, 3], [-2, -4, 2], [1.8, -4.2, 2], [-4, -0.8, 2], [4, -1, 2], [-1, -3, 3], [0.8, -2.2, 3], [-2.8, -3.6, 1], [2.8, -3.8, 1], [0, -4.6, 1]]
    const horns = (i, t) => spray(i, 9, 6, t, [[-2.6, -3.4, 2], [2.4, -3.2, 2]], [P.g])
    return [[
      mk((i) => { st(i, F[2], -1, 0) }),
      mk((i) => { place(i, ball, 9.5, 9, 0, 1.1); veins(i, 1.05) }),
      mk((i) => { place(i, ball, 9.5, 7.5, 0, 1.28); veins(i, 1.25) }),
      mk((i) => { for (let r = 11; r > 0; r--) for (let a = 0; a < 360; a += 3) { const q = r + (r > 7 ? Math.sin(a * 0.14) * 2.2 : 0); dot(i, 9.5 + Math.cos((a * Math.PI) / 180) * q, 9 + Math.sin((a * Math.PI) / 180) * q, r > 8 ? P.e : r > 5 ? '62cc22' : 'e6ffd0') } spray(i, 9, 8, 2, vs, SLIME, 0.4); glyph(i, 6, 4, EYE, P) }),
      mk((i) => { pool(i, 9.5, 8, 2, P.c, P.e); spray(i, 9, 8, 3, vs, SLIME); horns(i, 3); glyph(i, 6, 6, EYE, P) }),
      mk((i) => { pool(i, 9.5, 11, 3, P.c, P.e); spray(i, 9, 8, 4, vs, SLIME); horns(i, 4); glyph(i, 6, 12, EYE, P) }),
      mk((i) => { pool(i, 9.5, 13, 3, P.c, P.e); spray(i, 9, 8, 4.2, vs.slice(0, 6), SLIME); horns(i, 5); glyph(i, 6, 11, EYE, P) }),
      mk((i) => { pool(i, 9.5, 14, 3, P.c, P.e); horns(i, 6); glyph(i, 6, 12, DULL, P) }),
    ], [140, 110, 130, 80, 80, 80, 140, 220]]
  },

  FireElemental(F) {
    const COAL = ['......dd......', '....ddcbdd....', '..ddcbeebcdd..', '.dbceabbcaebd.', 'dbbcbbeabbcbbd'], K = (hot) => ({ a: hot ? 'f8ac01' : '7e1602', b: '1c1614', c: '3a302c', d: '100c0b', e: hot ? 'c65a01' : '3a0c07' })
    const puff = (i, x, y, r) => smoke(i, x, y, r, '4a4646'), cool = (n, k) => tone(F[n], 0.55 + k * 0.45, 0.25 + k * 0.75, 0.6)
    const sparks = (i, t) => { for (const [x, y, v] of [[2, 24, 5], [6, 20, 7], [11, 22, 6], [14, 26, 4], [9, 28, 8]]) dot(i, x + Math.sin(t + x) * 2, y - v * t, t > 2 ? 'a73201' : 'f8ac01') }
    return [[
      mk((i) => { squash(i, tone(F[1], 1.25, 1.35, 1.6), 1.12, 1.08) }),
      mk((i) => { squash(i, F[2], 1, 0.86); sparks(i, 1) }),
      mk((i) => { squash(i, cool(3, 0.85), 0.95, 0.68); sparks(i, 2); puff(i, 5, 7, 1) }),
      mk((i) => { squash(i, cool(4, 0.65), 0.9, 0.5); sparks(i, 3); puff(i, 11, 10, 2); puff(i, 5, 3, 1) }),
      mk((i) => { glyph(i, 1, h - 5, COAL, K(true)); squash(i, cool(0, 0.5), 0.75, 0.34); puff(i, 7, 14, 2); puff(i, 12, 6, 2) }),
      mk((i) => { squash(i, cool(1, 0.35), 0.5, 0.22); glyph(i, 1, h - 5, COAL, K(true)); puff(i, 9, 19, 2); puff(i, 6, 10, 2) }),
      mk((i) => { glyph(i, 1, h - 5, COAL, K(true)); puff(i, 7, 23, 1); puff(i, 10, 15, 2) }),
      mk((i) => { glyph(i, 1, h - 5, COAL, K(false)); puff(i, 9, 20, 1) }),
    ], [110, 90, 90, 90, 90, 100, 120, 220]]
  },

  GoblinMarauder(F, G) {
    const isHelm = (x, y, p) => y <= 6 && x >= 3 && x <= 12 && Math.abs(p[0] - p[1]) < 14 && Math.abs(p[1] - p[2]) < 14
    const helm = crop(cut(F[0], isHelm)), bare = cut(F[0], (x, y, p) => !isHelm(x, y, p) && x !== 14 && !(x <= 2 && y >= 8)), shield = crop(cut(F[0], (x, y) => x <= 2 && y >= 8))
    st0(bare, G)
    const spear = (i, x, y, deg) => { const a = (deg * Math.PI) / 180, [c, s] = [Math.sin(a), -Math.cos(a)]; line(i, x - c * 7, y - s * 7, x + c * 5, y + s * 5, '3d2c10'); line(i, x + c * 6, y + s * 6, x + c * 8, y + s * 8, 'd4d4da') }
    const vs = [[-1.8, -2.4], [1.6, -2.8], [0.6, -3.2], [-0.8, -1.8], [2.4, -1.6]]
    const drip = (i, dy) => { for (const [x, y, n] of [[5, 9, 3], [8, 8, 4], [10, 9, 2]]) line(i, x, y + dy, x, y + dy + n, GREEN[0]) }
    return [[
      mk((i) => { st(i, F[0], 0, 0); spray(i, 8, 8, 1, vs, GREEN) }),
      mk((i) => { spear(i, 15, 7, 12); st(i, bare, 0, 1); place(i, helm, 8, 1, 10); place(i, shield, 1, 12); spray(i, 8, 8, 2, vs, GREEN); drip(i, 1) }),
      mk((i) => { spear(i, 17, 9, 38); st(i, bare, 0, 3); place(i, helm, 11, -3, 40); place(i, shield, -1, 13, -25); spray(i, 8, 9, 3, vs, GREEN); drip(i, 3) }),
      mk((i) => { pool(i, 8, 5, 1, GREEN[1]); spear(i, 17, 13, 68); st(i, bare, 0, 5); place(i, helm, 16, 2, 100); place(i, shield, -2, 14, -70); drip(i, 4) }),
      mk((i) => { pool(i, 8, 9, 1, GREEN[1], GREEN[0]); spear(i, 16, 15, 90); squash(i, cut(bare, (_x, y) => y < 12), 1.05, 0.72); place(i, shield, -3, 15, -90); place(i, helm, 19, 11, 160); drip(i, 5) }),
      mk((i) => { pool(i, 8, 11, 2, GREEN[1], GREEN[0]); spear(i, 16, 15, 90); squash(i, blind(cut(bare, (_x, y) => y < 11)), 1.12, 0.62); place(i, shield, -3, 15, -90); place(i, helm, 20, 13, 180) }),
    ], [130, 100, 90, 90, 110, 240]]
  },

  IceGolem(F) {
    const cracks = (i, n) => { for (const [k, pts] of [[[5, 7], [8, 10], [6, 13], [9, 17]], [[8, 10], [12, 12], [14, 16]], [[6, 13], [2, 15], [1, 19]], [[5, 7], [3, 3], [1, 1]], [[8, 10], [11, 6], [10, 1]]].entries()) if (k < n) for (let q = 1; q < pts.length; q++) line(i, ...pts[q - 1], ...pts[q], q % 2 ? 'e4fbff' : '8fdcff') }
    const seeds = [[2, 2, -2.2, -2.6], [9, 2, 1.8, -3], [3, 7, -2.6, -1.2], [10, 7, 2.4, -1.6], [7, 11, 0.3, -1.6], [1, 13, -2.6, -0.6], [13, 12, 2.8, -0.8], [5, 16, -1.2, -0.4], [11, 17, 1.4, -0.4], [2, 20, -1.6, 0], [8, 20, 0, 0], [14, 20, 1.8, 0]]
    const bits = [[-4, -3], [4, -3.4], [-3, -4.6], [3, -4.8], [-5, -1.6], [5, -1.8], [1, -5.2], [-1.4, -3.8]], ice = ['e4fbff', '8fdcff', '3aa4e4'], cold = blind(tone(F[0], 1.15), '003b66')
    const at = (t) => mk((i) => { shatter(i, cold, seeds, t, '8fdcff'); spray(i, 8, 10, t * 1.1, bits, ice) })
    return [[
      mk((i) => { st(i, F[9]); cracks(i, 1) }),
      mk((i) => { st(i, F[9], 1, 0); cracks(i, 3) }),
      mk((i) => { st(i, tone(F[9], 1.35), 0, 0); cracks(i, 5) }),
      at(0.8), at(1.7), at(2.6), at(3.5), at(5),
    ], [120, 110, 120, 80, 80, 80, 90, 220]]
  },

  IronGolem(F) {
    const seeds = [[8, 2, 0.5, -3.4], [5, 7, -2, -2.6], [11, 7, 2.2, -2.4], [2, 13, -3, -1.4], [14, 13, 3, -1.6], [8, 12, 0.6, -2], [5, 18, -1.6, -0.6], [12, 18, 1.8, -0.6], [4, 22, -1, 0], [12, 22, 1, 0]]
    const iron = blind(tone(F[6], 1.7), '3a0a08'), core = (i, r) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y) / r; if (d < 1.05) dot(i, 8 + x, 18 + y, d < 0.4 ? 'fff4dc' : d < 0.7 ? 'ff8a5c' : 'ff1a10') } }
    const boom = (i, r) => { for (let y = -r - 3; y <= r + 3; y++) for (let x = -r - 3; x <= r + 3; x++) { const d = Math.hypot(x, y) + Math.sin(Math.atan2(y, x) * 7) * 1.8; if (d < r) dot(i, 8 + x, 13 + y, d < r * 0.35 ? 'fff4dc' : d < r * 0.6 ? 'fbc727' : d < r * 0.82 ? 'ff6a2c' : 'b01410') } }
    const hot = [[-4, -3.6], [4, -3.8], [-2, -5], [2.4, -5.2], [-5, -2], [5.2, -2]], puff = (i, x, y, r) => smoke(i, x, y, r, '4a4646')
    const at = (t, f) => mk((i) => { f?.(i); shatter(i, iron, seeds, t, '55585c'); spray(i, 8, 12, t * 1.1, hot, t > 2.5 ? ['7a0a06'] : ['fbc727', 'ff6a2c']) })
    return [[
      mk((i) => { st(i, F[2]); core(i, 1) }),
      mk((i) => { st(i, F[4], 1, 0); core(i, 3) }),
      mk((i) => { st(i, tone(F[6], 2.2, 1.1, 1.1), -1, 0); core(i, 5) }),
      mk((i) => { st(i, iron); boom(i, 13) }),
      at(1, (i) => boom(i, 9)), at(2, (i) => { puff(i, 5, 8, 3); puff(i, 11, 6, 3) }), at(3, (i) => { puff(i, 8, 2, 3); puff(i, 12, 9, 2) }), at(5.4, (i) => puff(i, 9, 0, 2)),
      mk((i) => { shatter(i, iron, seeds, 8, '55585c'); puff(i, 8, 9, 1) }),
    ], [110, 110, 120, 80, 80, 80, 90, 110, 200]]
  },

  Leech(F) {
    const live = crop(F[2]), belly = crop(blind(F[0], '3d1d00')), vs = [[-2.6, -2.6], [2.4, -3], [-1.2, -3.6], [1.2, -2.2], [3.2, -1.6]]
    const legs = (i, y, k) => { for (const [x, s] of [[4, -1], [7, 1], [10, -1], [13, 1]]) { line(i, x, y, x + s * k, y - 3, '3d1d00'); dot(i, x + s * (k + 1), y - 4, '693400') } }
    return [[
      mk((i) => { place(i, live, 8.5, 7, -12); spray(i, 5, 12, 1, vs, BLOOD) }),
      mk((i) => { place(i, live, 8.5, 5, -70); spray(i, 5, 12, 2, vs, BLOOD) }),
      mk((i) => { place(i, belly, 8.5, 5, -130); spray(i, 5, 12, 3, vs, BLOOD) }),
      mk((i) => { place(i, belly, 8.5, 9.5, 180, 1.05, 0.9); legs(i, 3, 1) }),
      mk((i) => { pool(i, 8.5, 9, 1, BLOOD[1], BLOOD[0]); legs(i, 6, 2); place(i, belly, 8.5, 11.5, 180, 1.12, 0.7) }),
      mk((i) => { pool(i, 8.5, 11, 2, BLOOD[1], BLOOD[0]); legs(i, 6, 0); place(i, tone(belly, 0.92), 8.5, 11.5, 180, 1.12, 0.68) }),
      mk((i) => { pool(i, 8.5, 13, 2, BLOOD[1], BLOOD[0]); legs(i, 9, 1); place(i, tone(belly, 0.82), 8.5, 13, 180, 1.18, 0.5) }),
    ], [110, 80, 80, 100, 100, 110, 220]]
  },

  Viper(F) {
    const head = crop(cut(F[0], (x, y) => y <= 11)), dead = crop(blind(cut(F[5], (x, y) => y <= 11 && y >= 1))), coil = cut(F[0], (x, y) => y >= 12)
    const NECK = ['010e04', '036221', '038731', '036221', '4f5620', '010e04'], neck = (i, x0, y0, x1, y1) => line(i, x0, y0, x1, y1, NECK, 6)
    const body = (i, k) => { const c = crop(coil); place(i, c, 8.5, h - 0.5 - (c.length * k) / 2, 0, 1 + (1 - k) * 0.3, k) }
    const vs = [[-2, -2.6], [2.2, -3], [1, -3.6], [-1, -1.6]]
    return [[
      mk((i) => { neck(i, 9, 14, 9, 8); body(i, 1); place(i, head, 8.5, 2, -10); spray(i, 8, 8, 1, vs, BLOOD) }),
      mk((i) => { neck(i, 9, 14, 12, 8); body(i, 1); place(i, head, 13, 5, 28); spray(i, 8, 8, 2, vs, BLOOD) }),
      mk((i) => { neck(i, 9, 14, 5, 9); body(i, 1); place(i, head, 3, 7, -30); spray(i, 8, 8, 3, vs, BLOOD) }),
      mk((i) => { body(i, 0.95); neck(i, 9, 14, 2, 12); place(i, dead, -1, 13, -62) }),
      mk((i) => { pool(i, 0, 7, 1, BLOOD[1]); body(i, 0.85); neck(i, 8, 16, 2, 17); place(i, dead, -3, 18.5, -90, 0.95, 1) }),
      mk((i) => { pool(i, 0, 10, 1, BLOOD[1], BLOOD[0]); body(i, 0.72); neck(i, 8, 18, 2, 19); place(i, dead, -3, 19, -90, 0.85, 1); line(i, -9, 22, -11, 23, 'bd2e2e') }),
      mk((i) => { pool(i, 0, 11, 2, BLOOD[1], BLOOD[0]); body(i, 0.62); neck(i, 8, 19, 2, 20); place(i, dead, -3, 19.5, -90, 0.75, 1); line(i, -9, 22, -12, 23, 'bd2e2e') }),
    ], [110, 100, 100, 90, 110, 120, 220]]
  },
}
/** The marauder's head without the helmet is the goblin's. */
function st0(img, G) { G.forEach((r, y) => r.forEach((p, x) => { if (y <= 6 && x >= 3 && x <= 12 && p && !img[y][x]) img[y][x] = p })) }

const G = await frame('Goblin', 0), cells = []
for (const id of Object.keys(DESIGN)) {
  const s = man[`monsters/${id}`]; [w, h] = [s.frameWidth, s.frameHeight]; m = Math.ceil(h / 2)
  const F = await Promise.all([...Array(s.frames).keys()].map((n) => frame(id, n))), [fs, ms] = DESIGN[id](F, G), [W, H] = [w + 2 * m, h + m]
  if (fs.length !== ms.length) throw new Error(`${id}: ${fs.length} frames, ${ms.length} times`)
  const pngs = await Promise.all(fs.map(toPng))
  await sharp(pngs, { join: { animated: true } }).gif({ delay: ms, loop: 1, dither: 0, effort: 10, interFrameMaxError: 0, interPaletteMaxError: 0 }).toFile(`${ROOT}public/assets/monsters/${id}_death.gif`)
  const first = await toPng(mk((i) => st(i, F[0]))), all = [first, ...pngs]
  await sharp(await flat(all.length * (W + 1), H + 1, all.map((input, n) => ({ input, left: n * (W + 1), top: 1 })), Math.floor(1500 / (all.length * (W + 1))) || 1)).toFile(`${OUT}die_${id}.png`)
  cells.push({ W, H, ms: [400, ...ms], all })
}
const [cw, ch, per] = [56, 54, 5], frames = [], step = 50
for (let t = 0; t < 2000; t += step) {
  const L = cells.map((c, k) => { let u = t, n = 0; while (n < c.all.length - 1 && u >= c.ms[n]) u -= c.ms[n++]; return { input: c.all[n], left: (k % per) * cw + ((cw - c.W) >> 1), top: Math.floor(k / per) * ch + ch - c.H - 1 } })
  frames.push(await flat(per * cw, Math.ceil(cells.length / per) * ch, L, 3))
}
await sharp(frames, { join: { animated: true } }).gif({ delay: frames.map(() => step), loop: 0, dither: 0 }).toFile(`${OUT}deaths_preview2.gif`)
const rowsImg = []; let y = 0; for (const id of Object.keys(DESIGN)) { const b = await sharp(`${OUT}die_${id}.png`).toBuffer(), q = await sharp(b).metadata(); rowsImg.push({ input: b, left: 0, top: y }); y += q.height + 6 }
await sharp({ create: { width: 1500, height: y, channels: 4, background: '#000' } }).composite(rowsImg).png().toFile(`${OUT}die_all.png`)
console.log('ok', cells.length, y)
