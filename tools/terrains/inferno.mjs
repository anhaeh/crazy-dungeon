import { blob, cells, clamp, crack, digits, get, light, line, mix, N, noise, pal, rand, ring, scatter, set, shape, stamp } from './lib.mjs'

/** The living pit: basalt over lava, walls of flesh and bone. */
export function inferno() {
  const BASALT = pal('#171214', '#231c1e', '#2a2224', '#322829', '#3b3030')
  const FLESH = pal('#260a0c', '#3a1012', '#4e1716', '#61201b', '#762c22', '#96402e')
  const BONE = pal('#3d2c24', '#6f5a45', '#9a8465', '#c4b08a')
  const LAVA = pal('#4a1108', '#a82c0a', '#ee6a12', '#ffc440', '#fff0a8')
  const FACE = pal('#080506', '#12090a', '#1f0d0d')
  const BLOOD = pal('#2c0a0b', '#420e0f', '#64161a')
  const ASH = pal('#3a3436', '#4c4546')
  const EYE = pal('#d8c49a', '#e8a020', '#8a2a10')
  const w = noise(9)
  const RIBS = ['....32....', '.22.21.22.', '21..32..12', '.22.21.22.', '21..32..12', '.11.21.11.']

  const bone = { 0: FACE[0], 1: BONE[0], 2: BONE[1], 3: BONE[2], 4: BONE[3] }
  const SKULL = ['..2332....', '.233332...', '.200302...', '.230032...', '..2222....', '..1.1.....']
  const SMALL_SKULL = ['.332.', '34332', '30302', '.222.']
  const stick = (img, pts) => pts.forEach(([x, y], i) => { set(img, x, y + 1, FACE[0]); set(img, x, y, BONE[i === 0 || i === pts.length - 1 ? 2 : 1]) })
  const gore = (img, dist, seed) => { const r = rand(seed); blob(img, (x, y) => dist(x, y) + r() * 0.3, () => BLOOD[r() < 0.35 ? 1 : 0]) }
  /** Glowing fissures: hottest around the first point. `walks`: [x, y, dx, dy, steps]. */
  const fissure = (img, seed, walks, margin = 0) => {
    const seen = new Set(), r = rand(seed)
    for (let [x, y, dx, dy, n] of walks) for (let i = 0; i < n; i++) {
      seen.add(`${x},${y}`)
      if (r() < 0.6) x += dx
      else y += dy
      if (r() < 0.12) y -= dy
    }
    const path = [...seen].map((c) => c.split(',').map(Number)).filter(([x, y]) => x > margin && y > margin && x < img.w - 1 - margin && y < img.h - 1 - margin)
    for (const [x, y] of path) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!seen.has(`${x + u},${y + v}`)) set(img, x + u, y + v, LAVA[0])
    const [cx, cy] = walks[0]
    path.forEach(([x, y], i) => { const d = Math.hypot(x - cx, y - cy); set(img, x, y, LAVA[d < 5 ? (i % 3 ? 2 : 3) : d < 9 ? 2 : 1]) })
  }

  /** Cooled crust you can walk on: plates of basalt with lava glowing in the gaps, hotter towards the middle. */
  const crust = (img, dist, seed, count) => {
    const r = rand(seed)
    const pts = Array.from({ length: count }, () => [r() * img.w, r() * img.h])
    const gap = (x, y) => { const [a, b] = pts.map(([px, py]) => Math.hypot(px - x, (py - y) * 1.2)).sort((p, q) => p - q); return b - a }
    blob(img, dist, (d, x, y) => {
      const g = gap(x, y), wide = 1.7 - d * 0.9
      if (g < wide) return LAVA[d < 0.4 && g < wide * 0.4 ? 3 : d < 0.75 ? 2 : 1]
      if (g < wide + 0.9) return LAVA[0]
      return gap(x, y - 1) < wide + 0.9 ? BASALT[4] : BASALT[r() < 0.25 ? 0 : r() < 0.7 ? 1 : 2]
    })
  }

  return {
    outline: FACE[0], rim: BONE, corner: 6,
    wobble: {
      n: digits('00011100000011110000'), e: digits('00001111000001110000'),
      w: digits('00111000001111100000'), s: digits('00001110000011100000'),
    },
    floor(v) {
      const f = noise(5 + v * 101), slabs = cells(31, 26, 1, v)
      return (k) => {
        const [, gap, id] = slabs[k]
        return BASALT[(gap < 0.7 ? 1 : 2) + (id % 4 === 0 ? 1 : 0) + (f[k] > 0.85 ? 1 : 0) - (f[k] < 0.25 ? 1 : 0)]
      }
    },
    details: [
      null, null, null,
      (img) => { const r = rand(4); blob(img, shape(10, 10, 7, 4.5, r, 0.2), (d) => (r() < 0.45 + d * 0.4 ? null : ASH[r() < 0.3 ? 1 : 0])) }, // drift of ash
      (img) => { const r = rand(23); crack(img, r, 3, 5, 0.1, 15, BASALT[0], BASALT[4]); crack(img, r, 9, 9, 0.3, 7, BASALT[0], BASALT[4]) },
      (img) => { for (const [x, y] of [[4, 5], [12, 8], [7, 14], [15, 15]]) { set(img, x, y, LAVA[1]); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(img, x + u, y + v, LAVA[0].map((q, i) => (q + BASALT[1][i]) >> 1)) } }, // embers
    ],
    foot: [
      (img) => { // glow of the embers under the wall
        const r = rand(6)
        for (let x = 0; x < N; x++) {
          const len = Math.round(2 + Math.sin(x * 0.9) * 1.5 + r() * 2)
          for (let y = 0; y < len; y++) set(img, x, y, y === 0 ? LAVA[r() < 0.4 ? 2 : 1] : y < len - 1 ? LAVA[1] : LAVA[0])
        }
      },
      (img) => { // blood running from the wall
        gore(img, shape(10, 1, 9, 6, rand(5), 0.2), 3)
        for (const [x, n] of [[4, 8], [9, 12], [14, 7]]) for (let y = 0; y < n; y++) { set(img, x, y, BLOOD[y < n - 3 ? 2 : 1]); if (y < n - 4) set(img, x + 1, y, BLOOD[1]) }
      },
      (img) => { // bones swept against it
        stamp(img, 1, 0, SMALL_SKULL, bone); stamp(img, 12, 1, SMALL_SKULL, bone)
        stick(img, [[6, 3], [7, 2], [8, 2], [9, 1], [10, 1]]); stick(img, [[5, 6], [6, 6], [7, 5], [8, 5], [9, 4]]); stick(img, [[15, 7], [16, 6], [17, 6], [18, 5]])
      },
    ],
    decorA: [
      (img) => fissure(img, 4, [[9, 9, 1, -1, 10], [2, 5, 1, 1, 17], [8, 10, -1, 1, 9]]),
      (img) => fissure(img, 17, [[10, 10, 1, 1, 12], [10, 10, -1, -1, 13], [9, 11, -1, 1, 9], [12, 9, 1, -1, 8]]),
      (img) => { light(img, 10, 10, 12, LAVA[1], 0.35, 3); crust(img, shape(10, 10, 8, 6.5, rand(12), 0.12), 6, 9) },
    ],
    decorB: [
      (img) => { // skull and bones in dried blood
        gore(img, (x, y) => Math.hypot((x - 11) / 7.5, (y - 12) / 5.5), 8)
        stamp(img, 4, 7, SKULL, bone)
        stick(img, [[11, 15], [12, 14], [13, 14], [14, 13], [15, 12]]); stick(img, [[12, 10], [13, 10], [14, 9], [15, 9]])
      },
      (img) => { // rib cage half swallowed by the ground
        gore(img, (x, y) => Math.hypot((x - 10) / 8.5, (y - 10) / 6.5), 21)
        line(img, 3, 10, 16, 10, BONE[2]); line(img, 3, 11, 16, 11, BONE[0])
        for (let x = 4; x < 16; x += 3) for (const s of [-1, 1]) for (let i = 1; i < 6; i++) { set(img, x + (i > 3 ? 1 : 0), 10 + s * i, BONE[i < 3 ? 3 : i < 5 ? 2 : 1]); set(img, x + 1 + (i > 3 ? 1 : 0), 10 + s * i, FACE[0]) }
      },
      (img) => { // a boil of flesh growing through the basalt
        const r = rand(9)
        blob(img, shape(10, 11, 7.5, 6, r, 0.14), (d) => FLESH[d > 0.85 ? 0 : d > 0.6 ? 1 : 2])
        for (const [x, y, s] of [[8, 9, 3], [13, 12, 2], [7, 14, 1.6]]) blob(img, (px, py) => Math.hypot(px - x, py - y) / s, (d, px, py) => FLESH[px + py < x + y - 1 ? 5 : d > 0.7 ? 2 : 4])
        set(img, 7, 8, BONE[3]); set(img, 12, 11, BONE[2])
      },
    ],
    top(v) {
      const flesh = cells(23, 11, 1, v)
      return (k) => {
        const [d, gap] = flesh[k]
        return FLESH[clamp((gap < 0.8 ? 0 : gap < 1.7 ? 1 : d < 1.5 ? 3 : 2) + (w[k] > 0.9 ? 1 : w[k] < 0.1 ? -1 : 0), 4)]
      }
    },
    topDetails: [
      null, null,
      (img) => { const r = rand(7); for (const [x, y, a, n] of [[4, 6, 0.04, 13], [9, 6, 0.2, 8], [12, 6, 0.85, 4]]) crack(img, r, x, y, a, n, FLESH[5], FLESH[0]) }, // swollen veins
      (img) => { for (const [x, y, s] of [[7, 6, 2.6], [12, 9, 2], [8, 12, 1.7]]) blob(img, (px, py) => Math.hypot(px - x, py - y) / s, (d, px, py) => (px + py < x + y - 1 ? FLESH[5] : d > 0.75 ? FLESH[0] : FLESH[4])); set(img, 6, 5, BONE[3]); set(img, 11, 8, BONE[2]) },
      (img) => { stamp(img, 5, 4, ['..000000..', '.04444440.', '0445335440', '0453003540', '0445335440', '.04444440.', '..000000..'], { 0: FLESH[0], 3: EYE[1], 4: FLESH[4], 5: EYE[0] }); stamp(img, 9, 7, ['00'], { 0: FACE[0] }) },
      (img) => { for (const [x, y] of [[5, 5], [10, 4], [14, 8], [8, 11]]) stamp(img, x, y, ['.4', '43', '32', '10'], { 0: FLESH[0], 1: BONE[0], 2: BONE[1], 3: BONE[2], 4: BONE[3] }) },
    ],
    rimAt({ k, outer, along }) { // vertebrae: a joint every 5px, thinner on the inner side
      if (along % 5 === 4) return outer ? BONE[0] : FLESH[0]
      if (!outer && along % 5 === 0) return FLESH[1]
      return BONE[outer ? (w[k] > 0.75 ? 3 : w[k] < 0.2 ? 1 : 2) : w[k] > 0.7 ? 1 : 0]
    },
    face: (v) => (k, x, fy) => { // rib cages (or raw flesh) over embers
      if (fy === 0) return FACE[0]
      if (fy === 7) return w[k] > 0.85 ? LAVA[1] : w[k] > 0.5 ? LAVA[0] : FACE[2]
      if (fy === 8) return w[k] > 0.85 ? LAVA[2] : w[k] > 0.5 ? LAVA[1] : LAVA[0]
      if (v >= 3) return FLESH[clamp((fy === 1 || fy === 6 ? 0 : 1) + (w[k] > 0.6 ? 1 : 0) + (x % 7 === 2 ? -1 : 0), 3)]
      const rib = v === 1 && ((x > 11 && x < 15 && fy > 3) || (x < 4 && fy === 5)) ? '.' : RIBS[fy - 1][x % 10] // 1: some are broken
      return rib === '.' ? FACE[w[k] > 0.7 ? 2 : 1] : BONE[rib - 1]
    },
    faceDetails: [
      null, null,
      (img) => { // lava pouring through the ribs
        for (let y = 0; y < 9; y++) for (let x = 7; x < 13; x++) set(img, x, y, LAVA[x === 7 || x === 12 ? 1 : (x * 3 + y) % 5 === 0 ? 4 : (x + y * 2) % 4 === 0 ? 2 : 3])
        line(img, 4, 8, 15, 8, LAVA[2]); line(img, 6, 8, 13, 8, LAVA[3]); line(img, 5, 7, 6, 7, LAVA[1]); line(img, 13, 7, 14, 7, LAVA[1])
      },
      (img) => { // watching eyes
        const key = { 0: FACE[0], 1: EYE[2], 2: EYE[1], 3: EYE[0], 4: FLESH[4] }
        stamp(img, 2, 1, ['..4444..', '.433334.', '43312334', '43302334', '.431334.', '..4444..'], key); stamp(img, 12, 2, ['.444.', '43234', '43034', '.444.'], key)
      },
      (img) => { // a mouth
        blob(img, (x, y) => Math.hypot((x - 9.5) / 8.5, (y - 3.8) / 3.4), (d) => (d > 0.82 ? FLESH[4] : FACE[0]))
        for (let x = 3; x < 17; x += 2) { const h = x > 5 && x < 14 ? 2 : 1; for (let i = 0; i < h; i++) { set(img, x, (h === 2 ? 1 : 2) + i, BONE[3 - i]); set(img, x + 1, (h === 2 ? 6 : 5) - i, BONE[3 - i]) } }
      },
      (img) => { for (const [x, y] of [[1, 2], [7, 1], [13, 2]]) stamp(img, x, y, ['.3332.', '343332', '300302', '330332', '.2222.'], bone) }, // skulls sunk in the flesh
    ],
    motifs: [
      (img) => { // burning pentagram
        const pts = Array.from({ length: 5 }, (_, i) => [30 + Math.cos((i / 5) * Math.PI * 2 - Math.PI / 2) * 23, 30 + Math.sin((i / 5) * Math.PI * 2 - Math.PI / 2) * 23])
        ring(img, 30, 30, 25, () => LAVA[0], 3.4)
        const star = (dy, c) => pts.forEach((p, i) => { const q = pts[(i + 2) % 5]; line(img, p[0], p[1] + dy, q[0], q[1] + dy, c) })
        star(1, LAVA[0]); star(-1, LAVA[0]); star(0, LAVA[1])
        ring(img, 30, 30, 25, (a, x, y) => ((x * 5 + y * 3) % 7 < 2 ? LAVA[3] : LAVA[2]), 1.2)
        for (let i = 0; i < 5; i++) { const q = pts[(i + 2) % 5], p = pts[i]; for (let t = 0.1; t < 1; t += 0.13) set(img, Math.round(p[0] + (q[0] - p[0]) * t), Math.round(p[1] + (q[1] - p[1]) * t), LAVA[2]) }
        gore(img, (x, y) => Math.hypot(x - 30, y - 30) / 7, 5); stamp(img, 27, 27, SMALL_SKULL, bone)
        for (const [x, y] of pts) { blob(img, (a, b) => Math.hypot(a - x, b - y) / 2.4, () => LAVA[1]); set(img, Math.round(x), Math.round(y), LAVA[4]); set(img, Math.round(x), Math.round(y) - 1, LAVA[3]) }
      },
      (img) => { // lava field under a thin crust
        const r = rand(47)
        light(img, 30, 30, 34, LAVA[1], 0.4, 11)
        crust(img, shape(30, 30, 25, 22, r, 0.1), 47, 34)
      },
      (img) => { // skull of something huge
        const r = rand(29)
        gore(img, (x, y) => Math.hypot((x - 20) / 17, (y - 21) / 16), 13)
        blob(img, (x, y) => Math.hypot((x - 20) / 12.5, (y - 16) / 11.5), (d, x, y) => BONE[d > 0.92 ? 0 : x + y < 30 ? 3 : x + y > 42 ? 1 : 2])
        for (let y = 24; y < 33; y++) for (let x = 13; x < 28; x++) set(img, x, y, BONE[y === 32 || x === 27 ? 0 : x < 16 ? 3 : 2])
        for (const x of [14.5, 25.5]) blob(img, shape(x, 18, 4, 3.8, r, 0.05), (d) => (d > 0.8 ? BONE[0] : d < 0.3 ? LAVA[1] : FACE[0]))
        stamp(img, 18, 22, ['.00.', '0000', '0..0'], bone)
        for (let x = 14; x < 28; x += 3) line(img, x, 28, x, 32, FACE[0])
        line(img, 14, 28, 26, 28, BONE[0]); crack(img, r, 22, 5, 0.3, 8, BONE[0], null)
        for (const [x0, s] of [[8, -1], [32, 1]]) for (let i = 0; i < 9; i++) { const x = x0 + Math.round(s * Math.sin(i / 3) * 4), y = 12 - i; set(img, x, y, BONE[2]); set(img, x + 1, y, BONE[1]); if (i < 6) set(img, x - 1, y, BONE[3]) }
        blob(img, () => 0, (_d, x, y) => mix(get(img, x, y), BASALT[1], y > 30 ? 0.65 : 0.35)) // half sunk in the ground
      },
      (img) => { // an eye opened in the ground
        const r = rand(66)
        blob(img, shape(20, 20, 17, 13, r, 0.12), (d) => FLESH[d > 0.9 ? 0 : d > 0.75 ? 1 : r() < 0.2 ? 3 : 2])
        const lid = (x, y) => Math.abs(y - 20) / (8.5 * Math.max(0.01, 1 - ((x - 20) / 13) ** 2))
        blob(img, lid, (d, x) => (Math.abs(x - 20) > 12 ? null : d > 0.85 ? FLESH[4] : EYE[0]))
        blob(img, (x, y) => Math.max(Math.hypot(x - 20, y - 20) / 6, lid(x, y) * 1.1), (d) => (d > 0.85 ? EYE[2] : r() < 0.3 ? LAVA[2] : EYE[1]))
        for (let y = 15; y < 26; y++) for (let x = 19; x < 22; x++) if (Math.abs(y - 20) + Math.abs(x - 20) * 3 < 6) set(img, x, y, FACE[0])
        set(img, 18, 17, LAVA[4]); set(img, 17, 17, LAVA[4])
        for (const [x, y, a] of [[10, 20, 0.02], [30, 21, 0.52], [12, 22, 0.95]]) crack(img, r, x, y, a, 4, BLOOD[2], null)
        scatter(img, r, 6, [5, 8, 35, 12], [['5'], ['55']], { 5: FLESH[5] })
      },
    ],
  }
}
