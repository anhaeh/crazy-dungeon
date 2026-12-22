import { blob, clamp, crack, digits, line, light, mod, N, noise, pal, rand, ring, scatter, set, shallows, shape, stamp } from './lib.mjs'

/** Buried halls: worked stone, blue marble, burial niches, candles and dark water. */
export function crypt() {
  const STONE = pal('#0e0d11', '#17151a', '#201e23', '#29262c', '#333037', '#3e3b42')
  const MARBLE = pal('#33374a', '#3b3f52', '#43475b', '#4d5268', '#5b6179')
  const RIM = pal('#262a38', '#3a4054', '#59617a', '#7d86a0')
  const FACE = pal('#09090c', '#121318', '#1c1e26', '#2b2f3c', '#3f4558')
  const OLD = pal('#5a554d', '#79715f', '#a39a82')
  const WATER = pal('#070a10', '#0c141d', '#12202d', '#1d3344', '#3c5c70', '#7f9fb0')
  const FIRE = pal('#5a2a12', '#c8641c', '#ffb43c', '#fff0b0')
  const WAX = pal('#7d745f', '#b8ad8c', '#ded6b8')
  const IRON = pal('#0c0d11', '#30343f', '#565d6e')
  const RUNE = pal('#1a2a40', '#2a5078', '#5596c4')
  const MOSS = pal('#16241c', '#22382a', '#335040')
  const w = noise(33)

  // Paving layouts: [x, y, width, height, tint]; every one keeps the joints on the tile's border.
  const LAYOUTS = [
    [[0, 0, 10, 10, 0], [10, 0, 10, 10, 0], [0, 10, 10, 10, 0], [10, 10, 10, 10, 0]],
    [[0, 0, 10, 10, 0], [10, 0, 10, 10, -1], [0, 10, 10, 10, -1], [10, 10, 10, 10, 0]],
    [[0, 0, 20, 10, 0], [0, 10, 10, 10, -1], [10, 10, 10, 10, 0]],
    [[0, 0, 10, 20, 0], [10, 0, 10, 10, 0], [10, 10, 10, 10, -1]],
    [[0, 0, 20, 20, 0]],
    [[0, 0, 10, 10, -1], [10, 0, 10, 10, 0], [0, 10, 20, 10, 0]],
  ]
  const pave = (v) => {
    const f = noise(21 + v * 101)
    return (k, x, y) => {
      const [bx, by, bw, bh, tint] = LAYOUTS[v].find(([a, b, c, d]) => x >= a && x < a + c && y >= b && y < b + d)
      const cx = x - bx, cy = y - by
      if (cx === 0 || cy === 0) return STONE[f[k] > 0.8 ? 1 : 0]
      if ((cx === 1 || cx === bw - 1) && (cy === 1 || cy === bh - 1)) return STONE[1]
      if (cx === bw - 1 || cy === bh - 1) return STONE[2]
      if (cx === 1 || cy === 1) return STONE[4 + tint]
      return STONE[3 + (f[k] > 0.85 ? 1 : f[k] < 0.15 ? -1 : 0) + (tint && f[k] < 0.6 ? tint : 0)]
    }
  }

  const FACES = [ // digits index FACE; b, c = bone; other letters are drawn as details
    [ // courses of blocks
      '44444444444444444444', '43333333324333333332', '43333333324333333332', '22222222222222222222', '33332433333333243333',
      '33332433333333243333', '22222222222222222222', '43333333324333333332', '22222222222222222222'],
    [ // two empty niches
      '44444444444444444444', '43322223344332222334', '43211112344321111234', '43100001344310000134', '43100001344310000134',
      '43100001344310000134', '43100001344310000134', '43211112344321111234', '22222222222222222222'],
    [ // one of them with a skull
      '44444444444444444444', '43322223344332222334', '43211112344321111234', '43100001344310bb0134', '4310000134431bbbb134',
      '4310000134431b0b0134', '43100001344310bbb134', '43211112344321111234', '22222222222222222222'],
    [ // a wide niche for candles
      '44444444444444444444', '43333322222222333334', '43333211111111233334', '43332110000001123334', '43332100000000123334',
      '43332100000000123334', '43332100000000123334', '43332222222222223334', '22222222222222222222'],
    [ // barred opening
      '44444444444444444444', '43333333333333333334', '43320000000000002334', '43320000000000002334', '43320000000000002334',
      '43320000000000002334', '43320000000000002334', '43333333333333333334', '22222222222222222222'],
    [ // ossuary shelf
      '44444444444444444444', '43222222222222222234', '43100000000000000134', '43100000000000000134', '43100000000000000134',
      '43100000000000000134', '43100000000000000134', '43222222222222222234', '22222222222222222222'],
  ]

  const old = { 0: STONE[0], 1: OLD[0], 2: OLD[1], 3: OLD[2] }
  const SKULL = ['.332.', '33322', '30302', '.332.', '.1.1.']
  const rubble = { 0: STONE[0], 1: STONE[2], 2: STONE[3], 3: STONE[5] }
  const RUBBLE = [['.333.', '32221', '12210', '.000.'], ['332', '110', '00.'], ['32', '10'], ['.33.', '3221', '2210', '000.']]
  const wax = { 0: STONE[0], 1: WAX[0], 2: WAX[1], 3: WAX[2], f: FIRE[2], F: FIRE[3], o: FIRE[1] }
  const CANDLE = ['.F.', '.f.', '.3.', '321', '321', '010']
  const SHORT = ['F', 'f', '3', '2', '0']
  const SHALLOW = [WATER[0], WATER[2], WATER[4], WATER[5]]

  return {
    outline: FACE[0], rim: RIM, corner: 0,
    wobble: { n: digits('0'.repeat(N)), e: digits('0'.repeat(N)), w: digits('0'.repeat(N)), s: digits('0'.repeat(N)) },
    floor: pave,
    details: [
      null, null, null,
      (img) => { crack(img, rand(4), 2, 4, 0.15, 9, STONE[0], STONE[4]) },
      (img) => { const r = rand(12); crack(img, r, 4, 3, 0.14, 15, STONE[0], STONE[4]); crack(img, r, 11, 9, 0.93, 7, STONE[0], STONE[4]) },
      (img) => { for (const [x, y] of [[8, 9], [9, 10], [10, 9], [11, 10], [10, 11], [9, 8], [10, 7]]) set(img, x, y, MOSS[(x + y) % 2]) },
    ],
    foot: [
      (img) => { // cobweb and dust
        for (const [x, y] of [[9, 0], [8, 4], [5, 7], [0, 9]]) line(img, 0, 0, x, y, STONE[5])
        for (const [a, b, c, d] of [[5, 0, 4, 2], [4, 2, 2, 4], [2, 4, 0, 5], [8, 0, 7, 3], [7, 3, 4, 6], [4, 6, 0, 8]]) line(img, a, b, c, d, STONE[4])
        scatter(img, rand(8), 8, [8, 0, 20, 5], [['1'], ['2'], ['11']], rubble)
      },
      (img) => { // blocks come loose
        stamp(img, 2, 0, ['.33333.', '3222221', '3222211', '0111110', '.00000.'], rubble)
        stamp(img, 10, 1, RUBBLE[1], rubble); stamp(img, 13, 0, RUBBLE[0], rubble); stamp(img, 8, 5, RUBBLE[2], rubble); stamp(img, 17, 5, RUBBLE[2], rubble)
      },
      (img) => { // damp seeping from the wall
        const r = rand(19)
        blob(img, shape(10, 0, 10, 7, r, 0.14), (d) => (r() < d * 0.7 ? null : r() < 0.25 ? MOSS[2] : r() < 0.6 ? MOSS[1] : MOSS[0]))
      },
    ],
    decorA: [
      (img) => { // shattered paving: bare dirt and rubble
        const r = rand(15)
        for (let y = 1; y < N; y++) for (let x = 1; x < N; x++)
          if (Math.hypot((x - 10) / 8, (y - 10.5) / 6.5) + r() * 0.3 < 1) set(img, x, y, STONE[r() < 0.3 ? 0 : 1])
        stamp(img, 5, 6, RUBBLE[0], rubble); stamp(img, 11, 10, RUBBLE[3], rubble); stamp(img, 6, 13, RUBBLE[1], rubble)
        stamp(img, 12, 6, RUBBLE[2], rubble); stamp(img, 10, 15, ['32', '00'], rubble)
      },
      (img) => { // iron drain
        stamp(img, 3, 3, ['11111111111111', ...Array(11).fill('10000000000002'), '12222222222222'], { 0: IRON[0], 1: STONE[1], 2: STONE[5] })
        for (let x = 5; x < 16; x += 3) { line(img, x, 4, x, 14, IRON[2]); line(img, x + 1, 4, x + 1, 14, IRON[1]) }
        line(img, 4, 9, 15, 9, IRON[2]); line(img, 4, 10, 15, 10, IRON[1])
      },
      (img) => { // a missing slab, with the dirt showing
        const r = rand(44)
        for (let y = 1; y < 10; y++) for (let x = 11; x < N; x++) set(img, x, y, y < 3 || x < 12 ? STONE[0] : STONE[r() < 0.25 ? 2 : r() < 0.5 ? 0 : 1])
        stamp(img, 13, 5, RUBBLE[1], rubble); stamp(img, 4, 12, ['.3333.', '322221', '322211', '011110'], rubble); crack(img, r, 11, 10, 0.4, 7, STONE[0], STONE[4])
      },
    ],
    decorB: [
      (img) => shallows(img, shape(10, 11, 8.5, 6, rand(3), 0.14), rand(11), SHALLOW, 4),
      (img) => { // candles left burning
        light(img, 10, 10, 11, FIRE[1], 0.45, 6)
        blob(img, shape(10, 14, 6, 2.6, rand(2)), () => WAX[0])
        stamp(img, 8, 7, CANDLE, wax); stamp(img, 5, 10, SHORT, wax); stamp(img, 12, 9, ['.F.', '.f.', '321', '321', '010'], wax); stamp(img, 15, 12, ['f', '2', '0'], wax)
      },
      (img) => { // bones
        stamp(img, 4, 5, ['.3333..', '333322.', '3003022', '3303022', '.33322.', '.1212..', '.0000..'], old)
        line(img, 10, 14, 16, 11, OLD[1]); line(img, 10, 15, 16, 12, STONE[0]); line(img, 6, 14, 12, 16, OLD[2]); line(img, 6, 15, 12, 17, STONE[0])
        for (const [x, y] of [[10, 13], [17, 11], [16, 10], [5, 13], [13, 16], [12, 15]]) set(img, x, y, OLD[2])
      },
    ],
    top(v) { // polished marble with diagonal veins
      const vein = noise(8 + v * 101)
      return (k, x, y) => {
        const q = vein[mod(x - y, N) * N + (mod(x + y, N) >> 2)] // short segments along each diagonal
        return MARBLE[clamp((q > 0.82 ? 3 : q < 0.25 ? 1 : 2) + (w[k] > 0.96 ? 1 : w[k] < 0.05 ? -1 : 0), 4)]
      }
    },
    topDetails: [
      null, null,
      (img) => { crack(img, rand(5), 4, 4, 0.1, 14, MARBLE[0], MARBLE[4]) },
      (img) => { // inlaid diamond
        for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) { set(img, 10 + s * i, 4 + i, RIM[s < 0 ? 3 : 1]); set(img, 10 + s * i, 14 - i, RIM[s < 0 ? 2 : 0]) }
        set(img, 10, 9, RIM[3]); set(img, 9, 9, RIM[2]); set(img, 11, 9, RIM[1]); set(img, 10, 8, RIM[2]); set(img, 10, 10, RIM[1])
      },
      (img) => { // sunken panel
        line(img, 4, 4, 15, 4, MARBLE[0]); line(img, 4, 4, 4, 14, MARBLE[0]); line(img, 15, 5, 15, 14, MARBLE[4]); line(img, 5, 14, 15, 14, MARBLE[4])
      },
      (img) => { scatter(img, rand(17), 7, [4, 4, 16, 15], [['32', '10'], ['2'], ['31']], { 0: MARBLE[0], 1: MARBLE[1], 2: MARBLE[4], 3: RIM[3] }) },
    ],
    rimAt({ k, outer, along }) { // bevelled blocks
      if (along % 10 === 9) return RIM[0]
      return RIM[outer ? (along % 10 === 0 || w[k] > 0.9 ? 3 : 2) : 0]
    },
    face: (v) => (k, x, fy) => {
      const ch = FACES[v][fy][x]
      if (ch === 'b') return OLD[fy < 5 ? 1 : 0]
      return FACE[clamp(+ch - (ch === '4' && w[k] < 0.15 ? 1 : 0), 4)]
    },
    faceDetails: [
      null, null, null,
      (img) => { // candles light the niche
        for (let y = 2; y < 7; y++) for (let x = 5; x < 15; x++) if (Math.hypot((x - 9.5) / 5, (y - 4) / 3) < 1) set(img, x, y, FIRE[0].map((q) => q >> 1))
        stamp(img, 9, 2, ['F', 'f', '3', '2', '2'], wax); stamp(img, 6, 4, ['F', '3', '2'], wax); stamp(img, 12, 3, ['F', 'f', '3', '2'], wax)
        set(img, 8, 3, FIRE[1]); set(img, 10, 3, FIRE[1]); line(img, 5, 7, 14, 7, FIRE[0]); set(img, 9, 7, WAX[1]); set(img, 12, 7, WAX[1])
      },
      (img) => { for (let x = 4; x < 16; x += 3) { line(img, x, 2, x, 6, IRON[2]); line(img, x + 1, 2, x + 1, 6, IRON[1]) } line(img, 4, 4, 15, 4, IRON[1]) },
      (img) => { // skulls over stacked bones
        for (const x of [4, 11]) stamp(img, x, 2, SKULL.slice(0, 4), { ...old, 0: FACE[0] })
        set(img, 9, 5, OLD[1]); set(img, 10, 5, OLD[2]); set(img, 9, 4, OLD[0])
        for (let x = 3; x < 17; x++) set(img, x, 6, x % 3 === 0 ? OLD[2] : x % 3 === 1 ? OLD[0] : FACE[0])
      },
    ],
    motifs: [
      (img) => { // summoning circle, still faintly alight
        const cut = (a, x, y) => ((x * 3 + y * 5) % 7 === 0 ? RUNE[0] : (x + y) % 5 === 0 ? RUNE[2] : RUNE[1])
        for (const rad of [26, 20]) { ring(img, 30, 31, rad, () => STONE[0], 1.2); ring(img, 30, 30, rad, cut, 1.2) }
        const pts = Array.from({ length: 7 }, (_, i) => [30 + Math.cos((i / 7) * Math.PI * 2 - Math.PI / 2) * 19, 30 + Math.sin((i / 7) * Math.PI * 2 - Math.PI / 2) * 19])
        for (let i = 0; i < 7; i++) { const [a, b] = [pts[i], pts[(i + 3) % 7]]; line(img, a[0], a[1] + 1, b[0], b[1] + 1, STONE[0]); line(img, ...a, ...b, RUNE[1]) }
        const GLYPHS = [['2.2', '.2.', '2.2'], ['222', '2..', '222'], ['.2.', '222', '.2.'], ['2.2', '222', '..2'], ['22.', '.2.', '.22'], ['222', '.2.', '2.2']]
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.26; stamp(img, Math.round(29 + Math.cos(a) * 23), Math.round(29 + Math.sin(a) * 23), GLYPHS[i % 6], { 2: RUNE[2] }) }
        ring(img, 30, 30, 6, cut, 1.2); stamp(img, 28, 28, ['.2.2.', '22222', '2.2.2', '22222', '.222.'], { 2: RUNE[2] })
      },
      (img) => { // worn rose mosaic
        const r = rand(40)
        blob(img, (x, y) => Math.hypot(x - 30, y - 30) / 27, (d, x, y) => {
          if (r() < 0.05 + (d > 0.8 ? 0.12 : 0)) return STONE[1] // lost pieces
          const a = Math.atan2(y - 30, x - 30), petal = mod(a / (Math.PI / 4) + 0.5, 1)
          if (d > 0.94 || Math.abs(d - 0.76) < 0.02 || Math.abs(d - 0.27) < 0.03) return STONE[0]
          if (d > 0.76) return Math.floor((a + 7) * 5.1) % 2 ? MARBLE[1] : STONE[4]
          if (d < 0.27) return d < 0.12 ? OLD[1] : MARBLE[3]
          const edge = Math.abs(petal - 0.5) * 2 * (0.55 + d)
          return edge > 0.86 ? STONE[0] : edge > 0.62 ? (petal < 0.5 ? MARBLE[2] : MARBLE[0]) : petal < 0.5 ? OLD[0] : STONE[5]
        })
      },
      (img) => { // tomb slab set in the floor
        stamp(img, 7, 2, ['0'.repeat(26), ...Array(34).fill(`04${'3'.repeat(22)}20`), `0${'2'.repeat(24)}0`, '0'.repeat(26)], { 0: STONE[0], 2: STONE[2], 3: STONE[4], 4: STONE[5] })
        const r = rand(26)
        scatter(img, r, 40, [9, 4, 31, 37], [['3'], ['33']], { 3: STONE[3] })
        for (const [a, b, c, d] of [[10, 5, 29, 5], [10, 5, 10, 35], [29, 5, 29, 35], [10, 35, 29, 35]]) line(img, a, b, c, d, STONE[2])
        stamp(img, 16, 8, ['.33333.', '3333332', '3003002', '3003002', '3330332', '.33332.', '.3.3.2.', '.......'], { ...old, 3: OLD[1], 2: OLD[0] })
        for (const [y, a, b] of [[18, 14, 25], [21, 13, 26], [24, 15, 24], [27, 13, 22]]) for (let x = a; x < b; x++) if (r() > 0.25) set(img, x, y, STONE[1])
        crack(img, r, 11, 33, 0.93, 20, STONE[0], STONE[5])
      },
      (img) => { // flooded hollow
        const r = rand(61)
        shallows(img, shape(20, 20, 17, 14, r, 0.12), r, SHALLOW, 9)
        stamp(img, 12, 21, RUBBLE[0], { ...rubble, 0: WATER[0] }); stamp(img, 25, 15, SKULL, { ...old, 0: WATER[0] })
      },
    ],
  }
}
