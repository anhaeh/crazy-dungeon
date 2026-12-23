import { blob, cells, clamp, crack, digits, flip, line, noise, pal, rand, scatter, set, shallows, shape, stamp } from './lib.mjs'

/** Overgrown ruins under the open sky: soil, limestone, ivy and wild flowers. */
export function plateau() {
  const SOIL = pal('#25271f', '#2d2f27', '#35362d', '#3d3d34', '#48473c')
  const ROCK = pal('#474645', '#53514f', '#5a5856', '#625f5d', '#6d6b66')
  const RIM = pal('#4a4a42', '#74736a', '#98968c', '#bdbbb0')
  const FACE = pal('#0b0c0b', '#1b1c1a', '#2a2b28', '#3b3c38', '#4f504a')
  const LEAF = pal('#0f1f0c', '#1a3511', '#294e18', '#426f25', '#5f9434')
  const PETAL = pal('#d8d2c0', '#d9a62e')
  const POPPY = pal('#6e1a16', '#b4322a', '#e0604a')
  const BELL = pal('#2e3a78', '#5a6cc0', '#9aaef0')
  const WATER = pal('#141c1a', '#1c3a3e', '#24504f', '#2f6660', '#5c9c8c', '#c0e4d0', '#6d6b56')
  const ROOT = pal('#1a140e', '#44331f', '#66502f')
  const w = noise(27)
  const IVY = ['46520013641000257310', '35641002463100146520', '10000000000000000012', '21000000000000000013', '12000000000000000021', '46653124665301356542'].map(digits)

  const grass = { 0: SOIL[0], 1: LEAF[0], 2: LEAF[1], 3: LEAF[2], 4: LEAF[3], 5: LEAF[4] }
  const TUFT = ['4...3..', '.3.4..4', '.32.33.', '2.3232.', '.22321.', '0111110']
  const TUFT2 = ['..4..3', '3..34.', '.3232.', '.2321.', '011110']
  const BLADE = ['4.3', '232', '011']
  const stone = { 0: SOIL[0], 1: ROCK[0], 2: ROCK[2], 3: RIM[1], 4: RIM[2], g: LEAF[2] }
  const STONES = [['.443.', '43321', '02110', '.000.'], ['43', '10'], ['43.', '321', '00.'], ['.4433.', '4g3321', '3gg211', '021110', '.0000.']]
  const poppy = (img, x, y) => { stamp(img, x - 1, y - 1, ['.22', '221', '.1.'], { 1: POPPY[0], 2: POPPY[1] }); set(img, x, y - 1, POPPY[2]); set(img, x, y + 2, LEAF[2]); set(img, x, y + 3, LEAF[1]) }
  const flower = (img, x, y, [a, b]) => { set(img, x, y - 1, a); set(img, x - 1, y, a); set(img, x + 1, y, a); set(img, x, y + 1, a); set(img, x, y, b); set(img, x, y + 2, LEAF[2]) }

  return {
    outline: FACE[0], rim: RIM, corner: 7,
    wobble: {
      n: digits('00000011221101100000'), e: digits('00000001122211000000'),
      w: digits('00000011222110110000'), s: digits('00112100011221100000'),
    },
    floor(v) {
      const f = noise(14 + v * 101), blobs = cells(19, 14, 1, v)
      return (k) => {
        const patch = [1, 2, 2, 3][blobs[k][2] % 4]
        return SOIL[clamp((patch + 2) / 2 + (f[k] > 0.8 ? 1 : f[k] < 0.25 ? -1 : 0) | 0, 4)]
      }
    },
    details: [
      null, null,
      (img) => scatter(img, rand(3), 9, [1, 1, 19, 18], [['3', '2'], ['.3', '2.'], ['4', '2']], { 2: LEAF[0], 3: LEAF[1], 4: LEAF[2] }), // sprouts
      (img) => scatter(img, rand(7), 6, [2, 2, 18, 18], [['32', '00'], ['2', '0']], { 0: SOIL[0], 2: ROCK[1], 3: ROCK[3] }), // gravel
      (img) => { // creeping moss
        const r = rand(28)
        blob(img, shape(10, 10, 8, 6, r, 0.2), (d) => (r() < 0.35 + d * 0.4 ? null : r() < 0.3 ? LEAF[2] : LEAF[1]))
      },
      (img) => { // half-buried paving stone
        stamp(img, 5, 5, ['.4433333.', '433222221', '322222221', '322222211', '322222211', '222222111', '.21111100', '..00000..'], { ...stone, 3: ROCK[3], 4: ROCK[4], 2: ROCK[1] })
        stamp(img, 3, 10, BLADE, grass); set(img, 12, 6, LEAF[2]); set(img, 13, 7, LEAF[1])
      },
    ],
    foot: [
      (img) => { // ivy spilling onto the ground
        const r = rand(16)
        for (let x = 0; x < 20; x++) {
          const len = Math.round(2 + 2.5 * Math.sin(x * 0.75) + r() * 2.5)
          for (let y = 0; y < len; y++) set(img, x, y, LEAF[y === len - 1 ? 0 : r() < 0.2 ? 3 : r() < 0.5 ? 2 : 1])
        }
      },
      (img) => { stamp(img, 1, 0, TUFT2, grass); stamp(img, 7, 0, BLADE, grass); stamp(img, 11, 0, TUFT, grass); stamp(img, 5, 3, BLADE, grass); flower(img, 9, 4, PETAL) },
      (img) => { stamp(img, 2, 0, STONES[3], stone); stamp(img, 9, 0, STONES[2], stone); stamp(img, 13, 1, STONES[0], stone); stamp(img, 8, 5, STONES[1], stone); stamp(img, 16, 5, BLADE, grass) },
    ],
    decorA: [
      (img) => { stamp(img, 3, 4, TUFT, grass); stamp(img, 11, 10, TUFT2, grass); stamp(img, 4, 14, BLADE, grass) },
      (img) => { // fern
        const c = [10, 12]
        for (const [dx, dy] of [[-8, -3], [-6, -7], [-1, -9], [5, -8], [8, -3], [7, 3], [-7, 3], [0, 5]]) {
          line(img, ...c, c[0] + dx, c[1] + dy, LEAF[2])
          for (let i = 0.3; i < 1; i += 0.24) {
            const x = Math.round(c[0] + dx * i), y = Math.round(c[1] + dy * i)
            set(img, x + (dy ? 1 : 0), y + (dx ? 1 : 0), LEAF[1]); set(img, x - (dy ? 1 : 0), y - (dx ? 1 : 0), LEAF[3])
          }
        }
        set(img, 10, 12, LEAF[0]); set(img, 11, 12, LEAF[0])
      },
      (img) => { stamp(img, 4, 6, ['..44333..', '.4333g21.', '43g32gg21', '3gg322211', '322222110', '.0211110.', '..00000..'], stone); stamp(img, 2, 11, BLADE, grass); stamp(img, 12, 11, TUFT2, grass); stamp(img, 14, 5, STONES[1], stone) },
    ],
    decorB: [
      (img) => { // wild flowers among creeping leaves
        stamp(img, 3, 4, [
          '..p.......43..', '.pyp.....34...', '..p..4..321...', '..3.43.32..p..', '..2.32321.pyp.', '43.2323211.p..',
          '.3322.12..23..', '..121p.232.2..', '....pyp1.322..', '...3.p..1..34.', '..43.2.......4', '...12.........',
        ], { ...grass, p: PETAL[0], y: PETAL[1] })
      },
      (img) => { // poppies
        for (const [x, y, art] of [[3, 9, TUFT], [10, 11, TUFT2], [9, 5, BLADE]]) stamp(img, x, y, art, grass)
        for (const [x, y] of [[4, 6], [10, 4], [15, 9], [8, 12]]) poppy(img, x, y)
      },
      (img) => { // bluebells
        for (const [x, y] of [[5, 13], [10, 11], [14, 14]]) stamp(img, x - 2, y, ['3...4', '.323.', '01210'], grass)
        for (const [x, y] of [[5, 5], [10, 3], [14, 6]]) { line(img, x, y, x, y + 8, LEAF[2]); stamp(img, x - 1, y, ['.2.', '21.', '.12', '21.', '.1.'], { 1: BELL[1], 2: BELL[2] }); set(img, x, y + 1, BELL[0]) }
      },
    ],
    top(v) { // weathered slab: hairline cracks
      const t = cells(52, 6, 1, v), g = noise(27 + v * 101)
      return (k) => {
        const [, gap] = t[k]
        if (gap < 0.45 && g[k] > 0.4) return ROCK[1]
        return ROCK[clamp(2 + (g[k] > 0.8 ? 1 : g[k] < 0.2 ? -1 : 0) + (gap < 1.4 && gap >= 0.45 ? 1 : 0), 4)]
      }
    },
    topDetails: [
      null, null,
      (img) => { const r = rand(9); crack(img, r, 4, 5, 0.08, 13, ROCK[0], ROCK[4]); crack(img, r, 9, 7, 0.24, 7, ROCK[0], ROCK[4]) },
      (img) => { // lichen
        const r = rand(33)
        for (const s of [shape(7, 6, 3.5, 2.5, r), shape(13, 11, 3, 2.5, r)]) blob(img, s, (d) => (r() < 0.25 ? null : d < 0.5 ? pal('#8c8a54')[0] : pal('#77764e')[0]))
      },
      (img) => { // grass taking hold
        const r = rand(35)
        blob(img, shape(10, 8, 6, 4, r, 0.2), (d) => (r() < d * 0.5 ? null : r() < 0.3 ? LEAF[3] : LEAF[2]))
        stamp(img, 8, 5, BLADE, { ...grass, 0: LEAF[1] })
      },
      (img) => { stamp(img, 5, 4, ['.44.', '4332', '1110'], { ...stone, 0: ROCK[0] }); stamp(img, 11, 6, ['43', '10'], { ...stone, 0: ROCK[0] }); set(img, 9, 8, LEAF[2]); set(img, 10, 8, LEAF[3]) },
    ],
    rimAt({ k, outer, along }) { // chipped limestone with moss in the joints
      if (w[k] < 0.13) return LEAF[outer ? 3 : 2]
      if (along % 7 === 6) return outer ? RIM[1] : FACE[3]
      return RIM[outer ? (w[k] > 0.55 ? 3 : 2) : w[k] > 0.5 ? 1 : 0]
    },
    face(v) { // dark rock behind hanging ivy
      const ivy = IVY[v]
      return (k, x, fy) => {
        const len = ivy[x]
        if (fy < len) return LEAF[clamp((w[k] > 0.75 ? 3 : w[k] > 0.35 ? 2 : 1) - (fy === len - 1 ? 1 : 0), 3)]
        if (fy === len && len > 0) return LEAF[0]
        if (fy === 8) return w[k] > 0.6 ? LEAF[1] : FACE[0]
        if (v >= 2 && v <= 4) { // uncovered masonry
          const course = Math.floor(fy / 3), joint = (x + (course % 2) * 5) % 10
          if (fy % 3 === 2 || joint === 9) return FACE[1]
          return FACE[clamp((fy % 3 === 0 || joint === 0 ? 4 : 3) - (w[k] < 0.2 ? 1 : 0), 4)]
        }
        return FACE[clamp((x % 6 === 0 ? 0 : 2) + (w[k] > 0.7 ? 1 : w[k] < 0.3 ? -1 : 0) + (fy < 3 ? 1 : 0), 4)]
      }
    },
    faceDetails: [
      null, null,
      (img) => { for (const [x, y] of [[4, 2], [5, 2], [5, 3], [13, 5], [14, 5], [14, 6], [9, 7]]) set(img, x, y, LEAF[(x + y) % 2 ? 2 : 1]) },
      (img) => { // carved face of some forgotten god
        stamp(img, 5, 0, ['.33333333.', '3322222233', '3200220023', '3210220123', '3222112223', '3222112223', '3210000123', '.32222223.'], { 0: FACE[0], 1: FACE[1], 2: ROCK[0], 3: ROCK[4] })
        set(img, 6, 1, LEAF[2]); set(img, 5, 1, LEAF[3]); set(img, 5, 2, LEAF[1])
      },
      (img) => { // roots breaking the masonry
        const r = rand(12)
        for (const [x, a, n] of [[4, 0.23, 9], [9, 0.29, 9], [10, 0.2, 9], [15, 0.26, 9]]) for (const [px, py] of crack(img, r, x, 0, a, n, ROOT[1], null)) { set(img, px + 1, py, ROOT[0]); if (py < 4) set(img, px - 1, py, ROOT[2]) }
      },
      (img) => { for (const [x, y] of [[2, 2], [7, 3], [11, 1], [16, 3], [13, 4]]) { set(img, x, y, BELL[2]); set(img, x + 1, y, BELL[1]); set(img, x, y + 1, BELL[1]) } },
    ],
    motifs: [
      (img) => { // rainwater among the grass
        const r = rand(70)
        const pond = shape(30, 30, 24, 20, r, 0.09)
        blob(img, (x, y) => pond(x, y) * 0.91, () => (r() < 0.4 ? LEAF[1] : r() < 0.3 ? LEAF[2] : SOIL[0]))
        shallows(img, pond, r, [WATER[0], WATER[2], WATER[4], WATER[5]], 11)
        const pad = { 1: LEAF[1], 2: LEAF[2], 3: LEAF[3], p: PETAL[0], y: PETAL[1] }
        stamp(img, 17, 25, ['.2332.', '223322', '2.2221', '.1111.'], pad); stamp(img, 35, 34, ['..233..', '.23p32.', '22pyp21', '.11p11.'], pad); stamp(img, 32, 20, ['.233', '2231', '.11.'], pad)
        for (const [x, y, art] of [[4, 12, TUFT], [48, 40, TUFT2], [12, 48, TUFT2], [46, 8, flip(TUFT)]]) stamp(img, x, y, art, grass)
        stamp(img, 50, 22, STONES[3], stone); stamp(img, 3, 34, STONES[0], stone)
      },
      (img) => { // remains of a paved court
        const r = rand(81)
        for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) {
          const x = 4 + col * 11 - (row % 2) * 3, y = 4 + row * 11
          if (Math.hypot(col - 2, row - 2) + r() * 1.3 > 2.9) continue // lost at the edges
          const tone = r() < 0.4 ? 0 : 1
          for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) {
            if ((i % 9 === 0 && j % 9 === 0) || r() < 0.03) continue
            set(img, x + i, y + j, i === 0 || j === 0 ? ROCK[2 + tone] : i === 9 || j === 9 ? SOIL[0] : ROCK[tone + (r() < 0.15 ? 1 : 0)])
          }
          if (r() < 0.35) crack(img, r, x + 2, y + 2, 0.1 + r() * 0.1, 8, SOIL[1], ROCK[3])
        }
        for (const [x, y, art] of [[13, 21, BLADE], [35, 12, TUFT2], [22, 42, TUFT], [44, 32, BLADE], [6, 33, TUFT2]]) stamp(img, x, y, art, grass)
        flower(img, 40, 45, PETAL); flower(img, 18, 12, PETAL)
      },
      (img) => { // carved sun disc
        const r = rand(18)
        blob(img, (x, y) => Math.hypot(x - 20, y - 21) / 17.6, () => SOIL[0])
        blob(img, (x, y) => Math.hypot(x - 20, y - 20) / 17, (d, x, y) => {
          const a = Math.atan2(y - 20, x - 20)
          if (d > 0.93) return y < 20 ? RIM[2] : ROCK[0]
          if (Math.abs(d - 0.74) < 0.035 || Math.abs(d - 0.3) < 0.045) return ROCK[0]
          if (d > 0.74) return Math.floor(((a + Math.PI) / Math.PI) * 8) % 2 ? ROCK[3] : ROCK[1]
          if (d < 0.3) return ROCK[4]
          const ray = Math.abs((((a + Math.PI) / (Math.PI / 4)) % 1) - 0.5) * 2
          return ray < 1.1 - d * 1.35 ? (r() < 0.2 ? ROCK[3] : ROCK[4]) : ROCK[r() < 0.25 ? 2 : 1]
        })
        stamp(img, 18, 18, ['1.1.1', '.....', '1...1', '.111.'], { 1: ROCK[0] })
        crack(img, r, 5, 13, 0.08, 17, SOIL[1], RIM[1])
        blob(img, shape(31, 30, 6, 5, r, 0.2), () => (r() < 0.3 ? null : r() < 0.4 ? LEAF[3] : LEAF[2])); stamp(img, 3, 27, BLADE, grass)
      },
      (img) => { // flower meadow
        const r = rand(90)
        blob(img, shape(20, 20, 17, 15, r, 0.14), (d) => (r() < d * 0.55 ? null : r() < 0.15 ? LEAF[3] : r() < 0.5 ? LEAF[2] : LEAF[1]))
        for (const [x, y, art] of [[7, 9, TUFT], [22, 7, TUFT2], [15, 18, TUFT], [27, 21, TUFT], [9, 26, TUFT2]]) stamp(img, x, y, art, grass)
        for (const [x, y, c] of [[10, 8, PETAL], [19, 12, POPPY], [28, 11, PETAL], [13, 19, POPPY], [24, 20, PETAL], [31, 25, POPPY], [18, 29, PETAL], [8, 22, PETAL], [25, 31, POPPY]]) c === POPPY ? poppy(img, x, y) : flower(img, x, y, c)
      },
    ],
  }
}
