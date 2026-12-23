import { blob, cells, clamp, digits, mod, N, noise, pal, rand, scatter, set, shape, stamp } from './lib.mjs'

/** Adventure Mode's village: grassy forest clearing surrounded by dense trees, wildflowers and cobble paths. */
export function village() {
  const GRASS = pal('#1e3615', '#28451b', '#325621', '#3e6828', '#4e7c33')
  const LEAF = pal('#0a1b0c', '#132d12', '#1d4218', '#2c5c20', '#417a2c', '#5e9b3c', '#7ab84d')
  const RIM = pal('#0b1a0b', '#173413', '#2b591e', '#498230')
  const BARK = pal('#160d08', '#2c1c12', '#472e1c', '#634129', '#7f5638')
  const STONE = pal('#3a3632', '#55504a', '#6e6862', '#8a847c')
  const FLOWER = pal('#c83a3a', '#e8d24a', '#e8e4dc', '#7a4ac8')
  const w = noise(31)

  const flowerKey = { 1: GRASS[0], 2: GRASS[3], r: FLOWER[0], y: FLOWER[1], w: FLOWER[2], v: FLOWER[3] }
  const stoneKey = { 0: BARK[0], 1: STONE[0], 2: STONE[1], 3: STONE[2], 4: STONE[3] }
  const TUFT = ['4..3', '.32.', '0110']
  const tuftKey = { 0: GRASS[0], 1: GRASS[1], 2: GRASS[2], 3: GRASS[3], 4: GRASS[4] }
  const cobble = (img, x, y, w0, h0, r) => {
    for (let j = 0; j < h0; j++) for (let i = 0; i < w0; i++) {
      if ((i === 0 || i === w0 - 1) && (j === 0 || j === h0 - 1)) continue
      set(img, x + i, y + j, i === 0 || j === 0 ? STONE[3] : i === w0 - 1 || j === h0 - 1 ? STONE[0] : STONE[r() < 0.35 ? 2 : 1])
    }
  }
  const CANOPY_DRIP = [
    '34321234432123432123',
    '23432123322343212232',
    '32234321234321233212',
    '43212343212344321233',
    '22343221233223432212',
    '34432234321234322342',
  ].map(digits)

  return {
    outline: LEAF[0], rim: RIM, corner: 6,
    wobble: {
      n: digits('00122100012210001100'), e: digits('00012210001221001100'),
      w: digits('00112100012210011000'), s: digits('00122100012100012100'),
    },
    floor(v) {
      const f = noise(5 + v * 101), blade = noise(23 + v * 53)
      return (k, x, y) => {
        const b = blade[mod(y - (x % 3), N) * N + x]
        return GRASS[clamp((b > 0.82 ? 3 : b < 0.18 ? 1 : 2) + (f[k] > 0.9 ? 1 : f[k] < 0.08 ? -1 : 0), 4)]
      }
    },
    details: [
      null, null,
      (img) => scatter(img, rand(7), 7, [1, 1, 19, 18], [['4', '2'], ['.3', '2.']], tuftKey),
      (img) => scatter(img, rand(11), 5, [2, 2, 18, 18], [['.w.', 'wyw', '.w.']], flowerKey),
      (img) => {
        const r = rand(19)
        blob(img, shape(10, 10, 6, 5, r, 0.2), (d) => (r() < 0.4 + d * 0.4 ? null : r() < 0.4 ? GRASS[4] : GRASS[3]))
      },
      (img) => {
        const r = rand(29)
        cobble(img, 6, 6, 8, 7, r)
        stamp(img, 4, 11, TUFT, tuftKey)
      },
    ],
    foot: [
      (img) => { // fallen leaves and moss along the tree line
        const r = rand(13)
        for (let x = 0; x < 20; x++) {
          const len = Math.round(2 + 2 * Math.sin(x * 0.8) + r() * 2)
          for (let y = 0; y < len; y++) set(img, x, y, LEAF[y === len - 1 ? 0 : r() < 0.3 ? 3 : 1])
        }
      },
      (img) => { // woodland flowers along the roots
        stamp(img, 2, 0, ['.r..w..y.', 'ryrwywyry', '.r2.2..y.'], flowerKey)
        stamp(img, 13, 1, ['.v.', 'vyv', '.2.'], flowerKey)
      },
      (img) => { // tall grass tufts under the trees
        stamp(img, 1, 0, TUFT, tuftKey); stamp(img, 8, 1, TUFT, tuftKey); stamp(img, 14, 0, TUFT, tuftKey)
      },
    ],
    decorA: [
      (img) => { // mixed wildflowers
        stamp(img, 3, 4, ['.r..', 'ryr.', '.r2.', '.2.1'], flowerKey)
        stamp(img, 12, 6, ['.w.', 'wyw', '.w.', '.2.'], flowerKey)
        stamp(img, 6, 12, ['.v...y.', 'vyv.yry', '.v2..y.', '..2..2.'], flowerKey)
        stamp(img, 14, 14, ['.r.', 'r2r', '.2.'], flowerKey)
      },
      (img) => { // buttercups
        for (const [x, y] of [[4, 5], [11, 4], [14, 11], [6, 13], [10, 9]])
          stamp(img, x, y, ['.y.', 'yry', '.2.'], flowerKey)
      },
      (img) => { // lavender sprigs
        for (const [x, y] of [[5, 4], [12, 6], [8, 12], [14, 13]])
          stamp(img, x, y, ['.v.', 'vvv', '.2.', '.1.'], flowerKey)
      },
    ],
    decorB: [
      (img) => { // worn path patch with pebbles
        const r = rand(9)
        for (let y = 2; y < N - 1; y++) for (let x = 2; x < N - 1; x++) {
          const d = Math.hypot((x - 10) / 7, (y - 10) / 5.5) + r() * 0.3
          if (d < 1) set(img, x, y, r() < 0.3 ? BARK[1] : BARK[2])
        }
        stamp(img, 6, 8, ['.33.', '3221', '0110'], stoneKey)
        stamp(img, 12, 11, ['32', '10'], stoneKey)
        stamp(img, 9, 13, ['.32', '321', '00.'], stoneKey)
      },
      (img) => { // stepping stones
        const r = rand(37)
        cobble(img, 2, 3, 7, 6, r); cobble(img, 11, 6, 6, 6, r); cobble(img, 5, 11, 7, 6, r)
      },
      (img) => { // flat village pavers
        const r = rand(41)
        cobble(img, 4, 4, 11, 10, r)
        stamp(img, 4, 4, TUFT, tuftKey); stamp(img, 12, 11, TUFT, tuftKey)
      },
    ],
    top(v) { // lush sculpted tree crowns: sunlit top-left leaf domes with deep shaded pockets
      const crowns = cells(41, 7, 1, v), g = noise(44 + v * 71)
      return (k, x, y) => {
        const [d, gap] = crowns[k]
        if (gap < 0.65) return LEAF[g[k] > 0.55 ? 1 : 0]
        const sun = ((N - x) + (N - y)) / (2 * N) // gentle light from top-left
        const dome = d < 1.8 ? 5.2 : d < 3.2 ? 4.2 : d < 4.6 ? 3.1 : 2.1
        return LEAF[clamp(Math.round(dome + (sun - 0.5) * 1.4 + (g[k] - 0.5) * 1.2), 6)]
      }
    },
    topDetails: [
      null, null,
      (img) => { // sunlit golden-green bough
        const r = rand(51)
        blob(img, shape(8, 7, 5.5, 4.5, r, 0.22), (d) => (r() < 0.25 ? null : d < 0.5 ? LEAF[6] : LEAF[5]))
      },
      (img) => { // delicate white & yellow blossoms in the crown
        for (const [x, y] of [[6, 6], [12, 9], [8, 12], [14, 5]]) {
          set(img, x, y, FLOWER[2]); set(img, x + 1, y, FLOWER[1])
        }
      },
      (img) => { // darker evergreen pine crown accent
        const r = rand(59)
        blob(img, shape(10, 10, 6, 5, r, 0.18), (d) => (r() < 0.2 ? null : d < 0.45 ? LEAF[4] : d < 0.8 ? LEAF[2] : LEAF[1]))
      },
      (img) => { // ripe red orchard apples peeking through leaves
        for (const [x, y] of [[5, 7], [13, 6], [9, 12], [14, 12]]) {
          set(img, x, y, FLOWER[0]); set(img, x, y - 1, LEAF[6])
        }
      },
    ],
    rimAt({ k, outer, along }) { // leafy canopy edge
      if (along % 4 === 3 && w[k] < 0.45) return LEAF[1]
      return RIM[outer ? (w[k] > 0.55 ? 3 : 2) : w[k] > 0.5 ? 1 : 0]
    },
    face(v) { // hanging boughs over thicker gnarled tree trunks, roots and woodland shade
      const drip = CANOPY_DRIP[v]
      const trunk = 4 + (v % 3) * 4 // one main sturdy trunk per tile variant (more natural, less picket-fence!)
      const farTrunk = (trunk + 10) % 16
      return (k, x, fy) => {
        const overhang = drip[x]
        if (fy < overhang) return LEAF[clamp((w[k] > 0.65 ? 5 : w[k] > 0.3 ? 3 : 2) - (fy === overhang - 1 ? 1 : 0), 6)]
        if (fy === overhang) return LEAF[0]
        if (fy === 8) { // roots flaring into mossy soil
          if (x >= trunk - 1 && x <= trunk + 5) return BARK[x === trunk || x === trunk + 1 ? 3 : 1]
          return w[k] > 0.45 ? LEAF[3] : LEAF[1]
        }
        if (x >= trunk && x <= trunk + 4) {
          const left = x === trunk, hi = x === trunk + 1, right = x === trunk + 4
          return BARK[right ? 0 : left ? 2 : hi ? (w[k] > 0.4 ? 4 : 3) : 2]
        }
        if (x >= farTrunk && x <= farTrunk + 2 && fy >= 3) return BARK[x === farTrunk ? 1 : 0] // distant deeper trunk
        return fy >= 6 ? LEAF[w[k] > 0.55 ? 2 : 1] : LEAF[w[k] > 0.78 ? 1 : 0]
      }
    },
    faceDetails: [
      null, null,
      (img) => { // little woodland flowers at the trunk roots
        for (const [x, y, c] of [[2, 7, FLOWER[2]], [9, 7, FLOWER[1]], [16, 7, FLOWER[0]]]) {
          set(img, x, y, c); set(img, x, y + 1, LEAF[3])
        }
      },
      (img) => { // red woodland mushrooms by the roots
        for (const [x, y] of [[8, 6], [10, 7]]) {
          set(img, x, y, FLOWER[0]); set(img, x + 1, y, FLOWER[0]); set(img, x, y + 1, FLOWER[2])
        }
      },
      (img) => { // mossy fern beside the trunks
        for (const [x, y] of [[7, 6], [8, 5], [9, 6], [10, 7], [8, 7]]) set(img, x, y, LEAF[4])
      },
      (img) => { // wild berry bush in the shade
        for (const [x, y] of [[7, 5], [9, 6], [11, 5]]) { set(img, x, y, FLOWER[0]); set(img, x + 1, y, LEAF[3]) }
      },
    ],
    motifs: [
      (img) => { // village cobblestone square (3×3)
        const r = rand(73)
        for (let row = 0; row < 6; row++) for (let col = 0; col < 6; col++) {
          const x = 3 + col * 9 + (row % 2) * 3, y = 3 + row * 9
          if (Math.hypot(x - 28, y - 28) > 25) continue
          cobble(img, x, y, 8, 8, r)
        }
      },
      (img) => { // circular flower garden (3×3)
        const r = rand(79)
        blob(img, shape(30, 30, 22, 18, r, 0.14), (d) => (r() < d * 0.5 ? null : r() < 0.35 ? GRASS[3] : GRASS[2]))
        for (const [x, y, ch] of [[16, 18, 'r'], [24, 14, 'y'], [38, 17, 'w'], [42, 28, 'v'], [34, 40, 'r'], [20, 38, 'y'], [14, 29, 'w'], [29, 28, 'v']])
          stamp(img, x, y, [`.${ch}.`, `${ch}y${ch}`, `.${ch}.`], flowerKey)
      },
      (img) => { // small stone patio (2×2)
        const r = rand(83)
        for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
          const x = 3 + col * 9, y = 3 + row * 9
          if (Math.hypot(col - 1.5, row - 1.5) > 1.8) continue
          cobble(img, x, y, 8, 8, r)
        }
      },
      (img) => { // wildflower meadow (2×2)
        const r = rand(89)
        blob(img, shape(20, 20, 15, 13, r, 0.16), (d) => (r() < d * 0.5 ? null : GRASS[3]))
        for (const [x, y, ch] of [[9, 10, 'r'], [18, 8, 'w'], [27, 13, 'y'], [13, 21, 'v'], [24, 24, 'r'], [17, 29, 'w']])
          stamp(img, x, y, [`.${ch}.`, `${ch}y${ch}`, '.2.'], flowerKey)
      },
    ],
  }
}
