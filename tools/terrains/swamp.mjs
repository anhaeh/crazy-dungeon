import { blob, cells, clamp, crack, digits, flip, light, line, N, noise, pal, rand, ring, scatter, set, shallows, shape, stamp } from './lib.mjs'

/** A fetid bog: black peat and mud, moss, murky water, reeds and lily pads, banks held together by roots. */
export function swamp() {
  const MUD = pal('#17180f', '#1f2015', '#27291b', '#303221', '#3b3c28')
  const MOSS = pal('#0f170a', '#1a2810', '#273c16', '#36521d', '#4d6c28')
  const TURF = pal('#1e1d13', '#28261a', '#312f20', '#3b3826', '#46422d')
  const RIM = pal('#2b2c19', '#454724', '#5f6330', '#7b7f40')
  const FACE = pal('#080907', '#12150d', '#1c2014', '#262b1b', '#323823')
  const WATER = pal('#0a100d', '#102019', '#182d22', '#21392c', '#44705a', '#9cc89a', '#4a4a30')
  const REED = pal('#24240f', '#3c3c18', '#5c5a26', '#837c36')
  const CAT = pal('#2e180c', '#4e2c14', '#6c4020')
  const ROOT = pal('#120d08', '#33261a', '#523e28')
  const BONE = pal('#5a4c3a', '#8a7a5e', '#b8a882')
  const WISP = pal('#2a5a44', '#5ea884', '#c4f0d0')
  const LILY = pal('#c0889a', '#e8c4cc')
  const w = noise(41)
  const MOSSHANG = ['46520013641000257310', '35641002463100146520', '20000000000000000012', '21000000000000000013', '12000000000000000021', '46653124665301356542'].map(digits)

  const reed = { 0: MUD[0], 1: REED[0], 2: REED[1], 3: REED[2], 4: REED[3], c: CAT[1], d: CAT[2], e: CAT[0] }
  const REEDS = ['.d...c..', '.d.c.d.c', '.3.d.3.d', '.3.3.2.3', '43.3.2.2', '.32.32.2', '.2.22.21', '0111111.']
  const REEDS2 = ['c...d', 'd.c.3', '3.d.3', '2.3.2', '32.21', '01110']
  const BLADE = ['3.4', '232', '011']
  const pad = { 1: MOSS[1], 2: MOSS[2], 3: MOSS[3], 4: MOSS[4], p: LILY[0], q: LILY[1] }
  const PAD = ['.2332.', '223322', '2.3221', '.1111.']
  const PAD2 = ['..233..', '.23q32.', '22qpq21', '.11q11.']
  const PAD3 = ['.233', '2231', '.11.']
  const bone = { 0: MUD[0], 1: BONE[0], 2: BONE[1], 3: BONE[2] }
  const SKULL = ['.333.', '32223', '30203', '.323.', '.1.1.']
  const fungus = { 0: FACE[0], 1: WISP[0], 2: WISP[1], 3: WISP[2] }
  const SHELF = ['.23.', '1221', '.11.']
  const glow = (img, cx, cy, radius, seed) => light(img, cx, cy, radius * 1.3, WISP[0], 0.35, seed)
  const SHALLOW = [WATER[0], WATER[2], WATER[4], WATER[5]]
  const bubbles = (img, r, n, [x0, y0, x1, y1]) => scatter(img, r, n, [x0, y0, x1, y1], [['5'], ['45'], ['4']], { 4: WATER[4], 5: WATER[5] })

  return {
    outline: FACE[0], rim: RIM, corner: 7,
    wobble: {
      n: digits('00011122110011100000'), e: digits('00001112211000110000'),
      w: digits('00011100112211100000'), s: digits('00122100011122100000'),
    },
    floor(v) { // wet peat in clods, moss creeping between them
      const f = noise(5 + v * 101), clods = cells(23, 12, 1.3, v)
      return (k) => {
        const [, gap, id] = clods[k]
        if (id % 5 === 0) return MOSS[clamp(1 + (f[k] > 0.7 ? 1 : f[k] < 0.2 ? -1 : 0), 4)]
        if (gap < 0.5) return MUD[0]
        return MUD[clamp(2 + (f[k] > 0.82 ? 1 : f[k] < 0.22 ? -1 : 0) - (id % 5 === 3 ? 1 : 0), 4)]
      }
    },
    details: [
      null, null,
      (img) => scatter(img, rand(3), 8, [1, 1, 19, 18], [['3', '2'], ['.3', '2.'], ['4', '2']], { 2: MOSS[1], 3: MOSS[2], 4: MOSS[3] }),
      (img) => { // a puddle left by the last rain
        const r = rand(14)
        shallows(img, shape(10, 11, 5.5, 3.2, r, 0.15), r, SHALLOW, 2)
      },
      (img) => { stamp(img, 6, 8, ['.12221.', '1233321', '.11.11.'], bone); set(img, 13, 5, BONE[0]); set(img, 14, 5, BONE[1]) },
      (img) => { // rotten twigs
        const r = rand(19)
        for (const [x, y, a, n] of [[3, 6, 0.05, 9], [8, 12, 0.92, 8], [12, 4, 0.3, 5]]) crack(img, r, x, y, a, n, ROOT[1], ROOT[0])
      },
    ],
    foot: [
      (img) => { // moss spilling off the bank
        const r = rand(16)
        for (let x = 0; x < N; x++) {
          const len = Math.round(2 + 2.5 * Math.sin(x * 0.7 + 1) + r() * 2.5)
          for (let y = 0; y < len; y++) set(img, x, y, MOSS[y === len - 1 ? 0 : r() < 0.2 ? 3 : r() < 0.5 ? 2 : 1])
        }
      },
      (img) => { stamp(img, 1, 0, REEDS, reed); stamp(img, 10, 1, REEDS2, reed); stamp(img, 15, 2, BLADE, reed) },
      (img) => { // water seeping out under the bank
        const r = rand(24)
        shallows(img, shape(10, 2, 9, 4.5, r, 0.12), r, SHALLOW, 3)
        stamp(img, 2, 0, BLADE, reed); stamp(img, 15, 0, BLADE, reed)
      },
    ],
    decorA: [
      (img) => { stamp(img, 3, 3, REEDS, reed); stamp(img, 11, 9, REEDS2, reed); stamp(img, 5, 14, BLADE, reed) },
      (img) => { // lily pads on black water
        const r = rand(33)
        shallows(img, shape(10, 10, 8.5, 6.5, r, 0.12), r, SHALLOW, 2)
        stamp(img, 4, 7, PAD, pad); stamp(img, 10, 10, PAD2, pad); stamp(img, 12, 5, PAD3, pad)
      },
      (img) => { // a rotten log sinking into the mud
        stamp(img, 2, 7, [
          '..1222222222221..', '.123333333333321c', '12344334443343321', '12333333333333321', '.122222222222221.', '..0000000000000..',
        ], { 0: MUD[0], 1: ROOT[0], 2: ROOT[1], 3: ROOT[2], 4: REED[2], c: CAT[2] })
        set(img, 6, 6, MOSS[3]); set(img, 7, 6, MOSS[2]); set(img, 12, 6, MOSS[3]); stamp(img, 14, 3, SHELF, { ...fungus, 0: MUD[0] })
      },
    ],
    decorB: [
      (img) => { // bog pool, bubbling
        const r = rand(41)
        shallows(img, shape(10, 10, 8, 6, r, 0.1), r, SHALLOW, 3)
        bubbles(img, r, 4, [5, 6, 15, 14])
      },
      (img) => { // a will-o'-wisp hovering over the mud
        glow(img, 10, 9, 9, 2)
        for (const [x, y, c] of [[10, 8, 2], [9, 8, 1], [11, 8, 1], [10, 7, 1], [10, 9, 1], [5, 13, 1], [15, 4, 1]]) set(img, x, y, WISP[c])
      },
      (img) => { // half-sunken skull among reeds
        stamp(img, 7, 8, SKULL, bone); stamp(img, 2, 6, REEDS2, reed); stamp(img, 13, 9, BLADE, reed)
        shallows(img, shape(9, 14, 5, 2, rand(8), 0.1), rand(9), SHALLOW, 1)
      },
    ],
    top(v) { // turf held together by roots
      const t = cells(61, 10, 1.4, v), g = noise(29 + v * 101)
      return (k) => {
        const [d, gap, id] = t[k]
        if (gap < 0.5 && g[k] > 0.35) return ROOT[1]
        if (id % 3 === 0 && g[k] > 0.25) return MOSS[clamp((d < 1.6 ? 3 : 2) - (g[k] < 0.45 ? 1 : 0), 4)]
        return TURF[clamp((gap < 1.2 ? 1 : d < 1.4 ? 4 : 3) - (g[k] < 0.2 ? 1 : 0) + (g[k] > 0.85 ? 1 : 0), 4)]
      }
    },
    topDetails: [
      null, null,
      (img) => { const r = rand(4); for (const [x, y, a, n] of [[3, 5, 0.06, 14], [6, 12, 0.94, 10]]) crack(img, r, x, y, a, n, ROOT[1], ROOT[2]) },
      (img) => { stamp(img, 5, 5, SHELF, { ...fungus, 0: TURF[0] }); stamp(img, 11, 9, SHELF, { ...fungus, 0: TURF[0] }) },
      (img) => { stamp(img, 4, 4, REEDS2, reed); stamp(img, 11, 6, BLADE, reed) },
      (img) => stamp(img, 7, 6, SKULL, { ...bone, 0: TURF[0] }),
    ],
    rimAt({ k, outer, along }) { // mossy lip of the bank
      if (w[k] < 0.18) return MOSS[outer ? 3 : 2]
      if (along % 6 === 5) return outer ? RIM[1] : ROOT[1]
      return RIM[outer ? (w[k] > 0.6 ? 3 : 2) : w[k] > 0.5 ? 1 : 0]
    },
    face(v) { // peat bank behind hanging moss, roots poking out, black water at its foot
      const hang = MOSSHANG[v]
      return (k, x, fy) => {
        const len = hang[x]
        if (fy < len) return MOSS[clamp((w[k] > 0.75 ? 3 : w[k] > 0.35 ? 2 : 1) - (fy === len - 1 ? 1 : 0), 3)]
        if (fy === len && len > 0) return MOSS[0]
        if (fy === 8) return w[k] > 0.7 ? WATER[3] : WATER[1]
        if (fy === 7 && w[k] > 0.6) return WATER[2]
        if ((x + v) % 7 === 0 && fy < 6) return ROOT[fy % 2 ? 1 : 2]
        return FACE[clamp(2 + (w[k] > 0.72 ? 1 : w[k] < 0.25 ? -1 : 0) - (fy > 5 ? 1 : 0), 4)]
      }
    },
    faceDetails: [
      null, null,
      (img) => { const r = rand(12); for (const [x, a, n] of [[4, 0.23, 8], [9, 0.29, 8], [15, 0.26, 8]]) for (const [px, py] of crack(img, r, x, 0, a, n, ROOT[1], null)) { set(img, px + 1, py, ROOT[0]); if (py < 4) set(img, px - 1, py, ROOT[2]) } },
      (img) => { stamp(img, 3, 2, SHELF, fungus); stamp(img, 12, 4, SHELF, fungus); stamp(img, 8, 0, ['.232.', '12221', '.111.'], fungus) },
      (img) => { // a trickle of bog water
        for (let y = 0; y < 8; y++) { set(img, 9, y, WATER[3]); set(img, 10, y, WATER[y % 3 === 1 ? 5 : 4]); set(img, 11, y, WATER[2]) }
        line(img, 6, 8, 14, 8, WATER[3]); set(img, 10, 8, WATER[5])
      },
      (img) => stamp(img, 7, 1, SKULL, { ...bone, 0: FACE[0] }),
    ],
    motifs: [
      (img) => { // black pond with lily pads, reeds round the edge
        const r = rand(70)
        const pond = shape(30, 30, 24, 20, r, 0.09)
        blob(img, (x, y) => pond(x, y) * 0.9, () => (r() < 0.4 ? MOSS[1] : r() < 0.3 ? MOSS[2] : MUD[0]))
        shallows(img, pond, r, SHALLOW, 12)
        stamp(img, 17, 25, PAD, pad); stamp(img, 35, 34, PAD2, pad); stamp(img, 32, 20, PAD3, pad); stamp(img, 24, 38, PAD3, pad)
        for (const [x, y, art] of [[4, 10, REEDS], [48, 38, REEDS2], [10, 46, REEDS2], [45, 6, flip(REEDS)]]) stamp(img, x, y, art, reed)
        bubbles(img, r, 5, [20, 22, 40, 40])
      },
      (img) => { // ring of will-o'-wisps over a drowned stone circle
        glow(img, 30, 30, 26, 8)
        const r = rand(5)
        ring(img, 30, 30, 15, () => (r() < 0.5 ? MUD[0] : MOSS[1]), 3)
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 - 1.2, x = Math.round(30 + Math.cos(a) * 15), y = Math.round(30 + Math.sin(a) * 14)
          stamp(img, x - 2, y - 2, ['.332.', '32211', '02110', '.000.'], { 0: MUD[0], 1: FACE[3], 2: RIM[1], 3: RIM[2] })
          set(img, x, y - 5, WISP[2]); set(img, x - 1, y - 5, WISP[1]); set(img, x + 1, y - 5, WISP[1]); set(img, x, y - 6, WISP[1])
        }
        shallows(img, shape(30, 31, 7, 5, r, 0.1), r, SHALLOW, 3)
      },
      (img) => { // fallen trunk furred with glowing fungus
        const r = rand(17)
        blob(img, shape(20, 22, 17, 9, r, 0.12), (d) => (r() < d - 0.3 ? null : r() < 0.4 ? MOSS[1] : MUD[1]))
        for (let x = 4; x < 37; x++) {
          const y0 = Math.round(18 + Math.sin(x * 0.2) * 1.2)
          for (let y = 0; y < 7; y++) set(img, x, y0 + y, y === 0 ? ROOT[2] : y === 6 ? MUD[0] : y < 3 ? (r() < 0.25 ? MOSS[3] : ROOT[2]) : ROOT[1])
        }
        for (let y = 18; y < 25; y++) { set(img, 3, y, ROOT[0]); set(img, 37, y, ROOT[0]) }
        for (const [x, y] of [[8, 14], [19, 13], [28, 15]]) { glow(img, x + 3, y + 2, 5, x); stamp(img, x, y, SHELF, { ...fungus, 0: MUD[0] }) }
      },
      (img) => { // bones of something that sank here
        const r = rand(52)
        shallows(img, shape(20, 21, 16, 12, r, 0.12), r, SHALLOW, 4)
        for (let i = 0; i < 6; i++) { const x = 9 + i * 4; line(img, x, 15, x - 1, 26, BONE[1]); set(img, x, 15, BONE[2]); set(img, x - 1, 26, BONE[0]) }
        line(img, 8, 20, 31, 20, BONE[2]); line(img, 8, 21, 31, 21, BONE[0])
        stamp(img, 30, 16, SKULL, { ...bone, 0: WATER[1] })
        stamp(img, 2, 4, REEDS2, reed); stamp(img, 32, 30, BLADE, reed)
      },
    ],
  }
}
