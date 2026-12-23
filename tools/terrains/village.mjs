import { blob, clamp, digits, mod, N, noise, pal, rand, scatter, set, shape, stamp } from './lib.mjs'

/** Adventure Mode's village: grass, wild flowers, thatched roofs and timber-framed cottages with warm windows. */
export function village() {
  const GRASS = pal('#1d3314', '#26421a', '#2f5220', '#3a6227', '#4a7632')
  const STRAW = pal('#4a3416', '#6b4c1e', '#8a6626', '#a98232', '#c9a24a')
  const RIM = pal('#2a1a0e', '#4a2e18', '#6b4426', '#8c5e36')
  const FACE = pal('#120c08', '#2a1a0e', '#4a2e18', '#a89a7c', '#c8baa0')
  const STONE = pal('#3a3632', '#55504a', '#6e6862', '#8a847c')
  const GLASS = pal('#d89a3a', '#f2c66a')
  const FLOWER = pal('#c83a3a', '#e8d24a', '#e8e4dc', '#7a4ac8')
  const w = noise(31)

  const flowerKey = { 1: GRASS[0], 2: GRASS[3], r: FLOWER[0], y: FLOWER[1], w: FLOWER[2], v: FLOWER[3] }
  const stoneKey = { 0: FACE[0], 1: STONE[0], 2: STONE[1], 3: STONE[2], 4: STONE[3] }
  const TUFT = ['4..3', '.32.', '0110']
  const tuftKey = { 0: GRASS[0], 1: GRASS[1], 2: GRASS[2], 3: GRASS[3], 4: GRASS[4] }
  const cobble = (img, x, y, w0, h0, r) => {
    for (let j = 0; j < h0; j++) for (let i = 0; i < w0; i++) {
      if ((i === 0 || i === w0 - 1) && (j === 0 || j === h0 - 1)) continue
      set(img, x + i, y + j, i === 0 || j === 0 ? STONE[3] : i === w0 - 1 || j === h0 - 1 ? STONE[0] : STONE[r() < 0.35 ? 2 : 1])
    }
  }

  return {
    outline: FACE[0], rim: RIM, corner: 3,
    wobble: {
      n: digits('00011000000110000000'), e: digits('00000110000001100000'),
      w: digits('00001100000011000000'), s: digits('00000000000000000000'),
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
      (img) => scatter(img, rand(7), 7, [1, 1, 19, 18], [['4', '2'], ['.3', '2.']], tuftKey), // grass sprouts
      (img) => scatter(img, rand(11), 5, [2, 2, 18, 18], [['.w.', 'wyw', '.w.']], flowerKey), // daisies
      (img) => { // small clover patch
        const r = rand(19)
        blob(img, shape(10, 10, 6, 5, r, 0.2), (d) => (r() < 0.4 + d * 0.4 ? null : r() < 0.4 ? GRASS[4] : GRASS[3]))
      },
      (img) => { // stepping stone in the grass
        const r = rand(29)
        cobble(img, 6, 6, 8, 7, r)
        stamp(img, 4, 11, TUFT, tuftKey)
      },
    ],
    foot: [
      (img) => { // stone garden border along cottage walls
        const r = rand(13)
        for (let x = 0; x < 20; x += 5) cobble(img, x, 0, 5, 4, r)
        stamp(img, 2, 4, TUFT, tuftKey); stamp(img, 14, 4, TUFT, tuftKey)
      },
      (img) => { // flower bed under a window
        stamp(img, 2, 0, ['.r..w..y.', 'ryrwywyry', '.r2.2..y.'], flowerKey)
        stamp(img, 13, 1, ['.v.', 'vyv', '.2.'], flowerKey)
      },
      (img) => { // tuft of tall grass against the footing
        stamp(img, 1, 0, TUFT, tuftKey); stamp(img, 7, 1, TUFT, tuftKey); stamp(img, 13, 0, TUFT, tuftKey)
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
      (img) => { // worn patch of dirt with pebbles
        const r = rand(9)
        for (let y = 2; y < N - 1; y++) for (let x = 2; x < N - 1; x++) {
          const d = Math.hypot((x - 10) / 7, (y - 10) / 5.5) + r() * 0.3
          if (d < 1) set(img, x, y, r() < 0.3 ? STRAW[0] : RIM[1])
        }
        stamp(img, 6, 8, ['.33.', '3221', '0110'], stoneKey)
        stamp(img, 12, 11, ['32', '10'], stoneKey)
        stamp(img, 9, 13, ['.32', '321', '00.'], stoneKey)
      },
      (img) => { // stepping stones
        const r = rand(37)
        cobble(img, 2, 3, 7, 6, r); cobble(img, 11, 6, 6, 6, r); cobble(img, 5, 11, 7, 6, r)
      },
      (img) => { // mossy flat stones
        const r = rand(41)
        cobble(img, 4, 4, 11, 10, r)
        stamp(img, 4, 4, TUFT, tuftKey); stamp(img, 12, 11, TUFT, tuftKey)
      },
    ],
    top(v) { // thatch: rows of straw, darker where each row tucks under the next
      const straw = noise(44 + v * 71)
      return (k, x, y) => {
        if (y % 4 === 3) return STRAW[straw[k] > 0.5 ? 1 : 0]
        const s = straw[(y - (y % 4)) * N + x]
        return STRAW[clamp((s > 0.7 ? 4 : s > 0.3 ? 3 : 2) - (y % 4 === 2 ? 1 : 0), 4)]
      }
    },
    topDetails: [
      null, null,
      (img) => { // weathered darker straw patch
        const r = rand(51)
        blob(img, shape(10, 9, 5, 4, r, 0.2), () => (r() < 0.3 ? null : STRAW[1]))
      },
      (img) => { // moss growing on the thatch
        const r = rand(57)
        blob(img, shape(8, 8, 4, 3, r, 0.2), () => (r() < 0.3 ? null : r() < 0.5 ? GRASS[3] : GRASS[2]))
      },
      (img) => { // stone chimney cap
        const r = rand(61)
        cobble(img, 6, 5, 8, 7, r)
        for (let y = 7; y <= 9; y++) for (let x = 8; x <= 11; x++) set(img, x, y, FACE[0])
      },
      (img) => { // brighter golden straw bundle
        for (let y = 5; y <= 11; y++) for (let x = 5; x <= 14; x++) if ((x + y) % 3 !== 0) set(img, x, y, STRAW[4])
      },
    ],
    rimAt({ k, outer, along }) { // wooden eaves
      if (along % 5 === 4) return RIM[0]
      return RIM[outer ? (w[k] > 0.6 ? 3 : 2) : 1]
    },
    face(v) { // plaster between timbers, a warm lit window (or timber brace), stone footing
      return (k, x, fy) => {
        if (fy === 8) return STONE[(x + (w[k] > 0.5 ? 1 : 0)) % 4 === 0 ? 0 : w[k] > 0.7 ? 2 : 1]
        if (fy === 0 || x % 10 === 0 || x % 10 === 9) return FACE[w[k] > 0.8 ? 1 : 2]
        if (v === 3 && x >= 6 && x <= 13 && fy >= 1) { // cottage door
          if (x === 6 || x === 13 || fy === 1) return FACE[1]
          return x === 11 && fy === 5 ? GLASS[1] : RIM[x % 2 ? 2 : 1]
        }
        const win = (v !== 2) && x % 10 >= 3 && x % 10 <= 6 && fy >= 2 && fy <= 5
        if (win) return x % 10 === 3 || x % 10 === 6 || fy === 2 || fy === 5 ? FACE[1] : GLASS[fy === 3 ? 1 : 0]
        return FACE[w[k] > 0.85 ? 3 : 4]
      }
    },
    faceDetails: [
      null, null,
      (img) => { // diagonal timber cross-brace
        for (let i = 1; i <= 7; i++) { set(img, 1 + i, i, FACE[2]); set(img, 18 - i, i, FACE[2]) }
      },
      null,
      (img) => { // flower box under left window
        for (let x = 3; x <= 6; x++) { set(img, x, 6, RIM[1]); set(img, x, 5, x % 2 ? FLOWER[0] : FLOWER[1]) }
      },
      (img) => { // ivy creeping up the timber wall
        for (const [x, y] of [[1, 7], [2, 6], [2, 5], [3, 4], [17, 7], [16, 6], [17, 5]]) set(img, x, y, GRASS[3])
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
