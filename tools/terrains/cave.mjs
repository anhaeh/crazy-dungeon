import { blob, cells, clamp, crack, digits, flip, light, line, mod, N, noise, pal, rand, scatter, set, shallows, shape, stamp } from './lib.mjs'

/** Damp tunnels: packed earth, rock with ore, glowing mushrooms and still water. */
export function cave() {
  const EARTH = pal('#28181b', '#321f21', '#3a2424', '#472b27', '#58372d')
  const STONE = pal('#332827', '#42342f', '#4e3f39', '#594840', '#665348')
  const RIM = pal('#3d2f2b', '#6b5344', '#917259', '#b8946e')
  const FACE = pal('#171216', '#2a2122', '#3a2d2c', '#4a3a36', '#5e4a41')
  const MUSH = pal('#1c4a4c', '#2f8a83', '#6fd0b8', '#cfc3a4')
  const WATER = pal('#120f16', '#10242c', '#16343b', '#1f4a4f', '#3f8480', '#9adcc8', '#7a5a45')
  const GOLD = pal('#7a4a1c', '#c98a2c', '#ffdc7a')
  const GEM = pal('#24305e', '#4a62b4', '#8fb0f0', '#dceaff')
  const BONE = pal('#6a5746', '#9c8568', '#c9b48e')
  const ROOT = pal('#1f1312', '#4b3122', '#6e4a30')
  const w = noise(12)
  const strata = digits('23124312342132413213')
  const DRIPS = ['57645867564785647586', '56867457856475684675', '57645867564785647586', '56457864567854675685', '54433222222233455675', '57645867775785647586'].map(digits)

  const rock = { 0: FACE[0], 1: STONE[2], 2: RIM[1], 3: RIM[2] }
  const ROCK = ['..332..', '.33221.', '.32211.', '0211110', '.00000.']
  const STONES = [['32', '10'], ['32.', '210', '00.'], ['.332.', '32211', '02110', '.000.']]
  const mush = { 0: EARTH[0], 1: MUSH[0], 2: MUSH[1], 3: MUSH[2], 4: MUSH[3] }
  const CAP = ['..232..', '.23322.', '2322221', '1.141.1', '...4...', '..040..']
  const MID = ['.232.', '23221', '1.4.1', '..4..', '.000.']
  const TINY = ['232', '141', '040']
  const gem = { 0: EARTH[0], 1: GEM[0], 2: GEM[1], 3: GEM[2], 4: GEM[3] }
  const CRYSTAL = ['..3..', '.342.', '.342.', '33421', '32421', '02110']

  const pebble = (img, x, y) => { set(img, x, y, STONE[3]); set(img, x + 1, y, STONE[2]); set(img, x, y + 1, EARTH[0]); set(img, x + 1, y + 1, EARTH[0]) }
  const glow = (img, cx, cy, radius, seed) => light(img, cx, cy, radius * 1.3, MUSH[1], 0.4, seed)
  const SHALLOW = [WATER[0], WATER[2], WATER[4], WATER[5]]

  return {
    outline: FACE[0], rim: RIM, corner: 6,
    wobble: {
      n: digits('00111000011100001100'), e: digits('00011100001110011000'),
      w: digits('00110011100001110000'), s: digits('00011100011000111000'),
    },
    floor(v) { // short horizontal streaks of packed earth
      const f = noise(3 + v * 101), run = noise(17 + v * 101)
      return (k, x, y) => {
        const s = run[y * N + mod(x + y * 7, N) - (mod(x + y * 7, N) % 3)]
        return EARTH[clamp((s < 0.25 ? 1 : s < 0.75 ? 2 : 3) + (f[k] > 0.88 ? 1 : f[k] < 0.18 ? -1 : 0), 4)]
      }
    },
    details: [
      null, null, null,
      (img) => { pebble(img, 4, 6); pebble(img, 13, 12); pebble(img, 8, 15); set(img, 14, 4, STONE[2]) },
      (img) => { const r = rand(6); crack(img, r, 3, 7, 0.06, 13, EARTH[0], EARTH[3]); crack(img, r, 9, 9, 0.2, 6, EARTH[0], EARTH[3]) },
      (img) => { // trodden, lighter earth
        const r = rand(9)
        blob(img, shape(10, 10, 7, 5, r, 0.15), (d) => (r() < 0.55 - d * 0.3 ? EARTH[3] : r() < 0.12 ? EARTH[4] : null))
      },
    ],
    foot: [
      (img) => { // stones fallen from the wall
        stamp(img, 1, 0, ['.332.', '32211', '02110', '.000.'], rock)
        stamp(img, 7, 1, ['32.', '210', '00.'], rock)
        stamp(img, 12, 0, ROCK, rock)
        pebble(img, 10, 5); pebble(img, 5, 6); pebble(img, 17, 7)
      },
      (img) => { // roots creeping out
        const r = rand(21)
        for (const [x, a, n] of [[2, 0.12, 9], [6, 0.3, 6], [10, 0.09, 10], [12, 0.36, 9], [17, 0.2, 7], [17, 0.42, 7]]) {
          const path = crack(img, r, x, 0, a, n, ROOT[1], ROOT[0])
          for (const [px, py] of path.slice(0, 3)) set(img, px, py, ROOT[2])
        }
      },
      (img) => { // mushrooms sheltered by the wall
        glow(img, 6, 3, 6, 4); glow(img, 15, 2, 4, 5)
        stamp(img, 3, 0, MID, mush); stamp(img, 8, 2, TINY, mush); stamp(img, 14, 1, TINY, mush)
      },
    ],
    decorA: [
      (img) => { // loose rocks
        stamp(img, 3, 5, ROCK, rock); stamp(img, 11, 11, STONES[2], rock); stamp(img, 6, 14, STONES[1], rock); stamp(img, 13, 5, STONES[0], rock)
      },
      (img) => { // a boulder sunk in the ground
        stamp(img, 4, 4, ['...33332...', '..3332221..', '.333222211.', '33322222111', '32222122110', '.2221111110', '.0111111100', '..0000000..'], rock)
        stamp(img, 13, 13, STONES[1], rock); stamp(img, 4, 14, STONES[0], rock)
      },
      (img) => { // crystals breaking through
        blob(img, shape(10, 12, 7.5, 4, rand(5)), (d) => (d > 0.7 ? EARTH[1] : EARTH[0]))
        stamp(img, 8, 4, ['..3..', '.342.', '.342.', '.342.', '33421', '32421', '32421', '02110'], gem)
        stamp(img, 4, 8, CRYSTAL.slice(1), gem); stamp(img, 13, 9, ['.3.', '342', '321', '010'], gem)
      },
    ],
    decorB: [
      (img) => { glow(img, 9, 10, 9, 2); stamp(img, 4, 5, CAP, mush); stamp(img, 11, 9, MID, mush); stamp(img, 7, 13, TINY, mush) },
      (img) => { // a trail of small ones
        glow(img, 10, 10, 8, 3)
        for (const [x, y] of [[3, 12], [6, 8], [10, 5], [14, 8], [8, 14]]) stamp(img, x, y, TINY, mush)
        stamp(img, 11, 11, MID, mush)
      },
      (img) => shallows(img, shape(10, 10, 8, 5.5, rand(31)), rand(3), SHALLOW, 3),
    ],
    top(v) {
      const t = cells(41, 22, 1.7, v)
      return (k) => {
        const [d, gap] = t[k]
        return STONE[clamp((gap < 0.6 ? 1 : gap < 1.4 ? 2 : d < 1.3 ? 4 : 3) - (w[k] < 0.15 ? 1 : 0), 4)]
      }
    },
    topDetails: [
      null, null,
      (img) => { const r = rand(2); crack(img, r, 4, 4, 0.12, 13, STONE[0], STONE[4]); crack(img, r, 10, 7, 0.95, 6, STONE[0], STONE[4]) },
      (img) => { // luminous moss
        const r = rand(13)
        blob(img, shape(9, 7, 6, 3.5, r, 0.2), (d) => (r() < 0.25 ? null : d < 0.45 && r() < 0.35 ? MUSH[1] : MUSH[0]))
      },
      (img) => { for (const [x, y] of [[5, 5], [8, 7], [12, 4], [13, 9], [7, 12], [11, 13]]) { set(img, x, y, GOLD[1]); set(img, x + 1, y, GOLD[0]); set(img, x, y + 1, GOLD[0]) } set(img, 8, 7, GOLD[2]) },
      (img) => { stamp(img, 5, 4, ['.332.', '32211', '02110', '.000.'], { ...rock, 0: STONE[0] }); stamp(img, 11, 7, STONES[1], { ...rock, 0: STONE[0] }) },
    ],
    rimAt({ k, outer, along }) { // cobbles
      if (along % 4 === 3) return outer ? RIM[0] : FACE[2]
      return RIM[outer ? (w[k] > 0.65 ? 3 : 2) : w[k] > 0.5 ? 1 : 0]
    },
    face(v) { // rock strata ending in stalactites, over a dark hollow with rubble
      const drip = DRIPS[v]
      return (k, x, fy) => {
        if (fy === 8) return x % 5 === 1 || x % 7 === 3 ? RIM[1] : FACE[1]
        if (fy === 7 && (x % 5 === 1 || w[k] > 0.85)) return RIM[0]
        if (fy > drip[x]) return FACE[0]
        if (fy === drip[x]) return FACE[1]
        if (w[k] > 0.965) return RIM[3] // ore glint
        return FACE[clamp(strata[(x + v * 3) % 20] + (fy < 2 ? 0 : -1) + (w[k] > 0.7 ? 1 : 0), 4)]
      }
    },
    faceDetails: [
      null, null,
      (img) => { // gold vein
        for (const [x, y] of [[2, 4], [3, 3], [4, 3], [5, 2], [6, 2], [7, 3], [8, 4], [9, 4], [10, 3], [11, 2], [12, 2], [13, 1], [14, 2], [15, 3], [16, 3]]) {
          set(img, x, y, GOLD[(x * 7) % 3 === 0 ? 2 : 1]); set(img, x, y + 1, GOLD[0])
        }
      },
      (img) => { stamp(img, 3, 2, CRYSTAL, { ...gem, 0: FACE[0] }); stamp(img, 11, 1, ['..3..', '.342.', '.342.', '33421', '32421', '32421', '02110'], { ...gem, 0: FACE[0] }); stamp(img, 8, 5, ['.3.', '342', '010'], gem) },
      (img) => { stamp(img, 5, 3, MID, { ...mush, 0: FACE[0] }); stamp(img, 11, 5, TINY, { ...mush, 0: FACE[0] }) },
      (img) => { // a trickle of water
        for (let y = 0; y < 8; y++) { set(img, 9, y, WATER[3]); set(img, 10, y, WATER[y % 3 === 1 ? 5 : 4]); set(img, 11, y, WATER[2]) }
        line(img, 6, 8, 14, 8, WATER[3]); line(img, 8, 8, 12, 8, WATER[4]); set(img, 10, 8, WATER[5])
      },
    ],
    motifs: [
      (img) => { // water seeping up from below
        const r = rand(77)
        const lake = shape(29, 30, 24, 21, r, 0.09)
        blob(img, (x, y) => lake(x, y) * 0.92, () => (r() < 0.3 ? EARTH[0] : EARTH[1]))
        shallows(img, lake, r, SHALLOW, 13)
        stamp(img, 34, 27, ROCK, { ...rock, 0: WATER[1] }); stamp(img, 29, 31, STONES[1], { ...rock, 0: WATER[1] })
        stamp(img, 6, 42, CAP, mush); stamp(img, 13, 49, TINY, mush); stamp(img, 48, 10, MID, mush); stamp(img, 44, 47, STONES[2], rock); stamp(img, 8, 9, STONES[2], rock)
      },
      (img) => { // ring of mushrooms
        glow(img, 30, 30, 26, 8)
        const arts = [CAP, MID, TINY, MID, TINY, CAP, TINY, MID, TINY, MID, CAP, TINY]
        arts.map((art, i) => { const a = (i / arts.length) * Math.PI * 2 - 1.3; return [30 + Math.cos(a) * 21, 30 + Math.sin(a) * 20, i % 2 ? art : flip(art)] })
          .sort((p, q) => p[1] - q[1])
          .forEach(([x, y, art]) => stamp(img, Math.round(x - art[0].length / 2), Math.round(y - art.length / 2), art, mush))
        scatter(img, rand(3), 9, [20, 20, 42, 42], [['2'], ['3'], ['1']], mush)
      },
      (img) => { // fossil coiled in the rock
        const r = rand(14)
        blob(img, shape(20, 20, 17, 15, r, 0.08), (d) => (d > 0.9 ? EARTH[0] : r() < 0.2 ? STONE[0] : STONE[1]))
        for (let a = 0; a < Math.PI * 5.2; a += 0.05) {
          const rad = 1 + a * 0.72, x = Math.round(20 + Math.cos(a) * rad), y = Math.round(20 + Math.sin(a) * rad * 0.92)
          set(img, x, y + 1, STONE[0])
          set(img, x, y, BONE[Math.sin(a) < -0.3 ? 2 : Math.sin(a) < 0.5 ? 1 : 0])
        }
        for (let a = Math.PI * 2; a < Math.PI * 5.1; a += 0.42) set(img, Math.round(20 + Math.cos(a) * (a * 0.72 - 1)), Math.round(20 + Math.sin(a) * (a * 0.72 - 1) * 0.92), BONE[0])
      },
      (img) => { // cold campfire
        const r = rand(52)
        blob(img, shape(20, 21, 13, 11, r, 0.1), (d) => (r() < d - 0.25 ? null : r() < 0.4 ? EARTH[0] : FACE[0]))
        blob(img, shape(20, 21, 6, 4.5, r, 0.12), () => (r() < 0.3 ? STONE[3] : r() < 0.5 ? STONE[1] : FACE[1]))
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + 0.2
          stamp(img, Math.round(18 + Math.cos(a) * 10), Math.round(19 + Math.sin(a) * 8), i % 3 ? ['332', '211', '000'] : ['.332', '3221', '0110'], rock)
        }
        line(img, 15, 22, 24, 18, ROOT[1]); line(img, 15, 23, 24, 19, ROOT[0]); line(img, 16, 18, 25, 23, ROOT[2]); line(img, 16, 19, 25, 24, ROOT[0])
        set(img, 20, 20, GOLD[1]); set(img, 21, 21, GOLD[0]); set(img, 18, 21, GOLD[0])
      },
    ],
  }
}
