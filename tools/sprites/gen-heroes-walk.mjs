// Builds the walk charsets of the wizard, priest and archer: rows down, left, right, up x 4 frames of 16x16.
//   node tools/sprites/gen-heroes-walk.mjs
import { isMain, OUT, ROOT, sharp } from './env.mjs'
const N = 16
const IDS = ['wizard', 'priest', 'archer']

const blank = () => Array.from({ length: N }, () => Array(N).fill(null))
const inside = (x, y) => x >= 0 && x < N && y >= 0 && y < N
const mirror = (img) => img.map((row) => [...row].reverse())
function paint(img, pal, runs, dx = 0, dy = 0) {
  for (const [y, x, str] of runs) [...str].forEach((c, i) => {
    if (c === '.' || !inside(x + i + dx, y + dy)) return
    if (!pal[c]) throw new Error(`no colour ${c} in ${str}`)
    img[y + dy][x + i + dx] = [0, 2, 4].map((k) => parseInt(pal[c].slice(k, k + 2), 16)).concat(255)
  })
  return img
}
function blit(dst, src, dx, dy, pick = () => true) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
    if (src[y][x] && pick(x, y) && inside(x + dx, y + dy)) dst[y + dy][x + dx] = src[y][x]
  return dst
}
async function original(id) {
  const raw = await sharp(`${ROOT}public/assets/sprites/heroes__${id}.png`).ensureAlpha().raw().toBuffer()
  const img = blank()
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4
    if (raw[i + 3] >= 128) img[y][x] = [...raw.subarray(i, i + 3), 255]
  }
  return img
}

/** On a step the body sinks 1px, one arm stays up, and either the hem sways or one foot is lifted. */
function frontal(base, step, { armA, armB, robe }) {
  if (step === 0) return blit(blank(), base, 0, 0)
  const img = blank()
  if (robe) blit(img, base, step === 1 ? 1 : -1, 0, (x, y) => y === 15)
  else blit(img, base, 0, 0, (x, y) => y === 15 && (step === 1 ? x >= 8 : x < 8))
  blit(img, base, 0, 1, (x, y) => y <= 13 || (!robe && armA?.(x, y)))
  const up = step === 1 ? armA : armB
  if (up) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (base[y][x] && up(x, y) && y < 15) img[y + 1][x] = null
    blit(img, base, 0, 0, up)
  }
  return img
}
const flip = (f) => f && ((x, y) => f(15 - x, y))

const SIDE_LEGS = (near, far) => [
  [[14, 6, far + near + near + far], [15, 6, far + near + near + near]],
  [[15, 4, far + far], [15, 10, near + near]],
  [[15, 4, near + near], [15, 10, far + far]],
]

const HEROES = {
  wizard: {
    pal: {
      a: '001e22', b: '1f4537', c: '315a51', d: '65817a', e: '22413b', f: '0d2d2c', g: '19312d', h: '0e2420', i: '003027',
      k: '001a1c', l: '000102', m: '0a1e1e', n: '183d35', H: 'e8856a', F: 'e78a6e', D: 'de5d4a', B: '59362b', E: '555454',
    },
    robe: true,
    armA: (x, y) => y === 13 && x <= 3,
    armB: (x, y) => y === 13 && x >= 12,
    mirrorBack: false,
    back: [
      [2, 4, 'ccbbenng'], [3, 3, 'nccbbbennb'], [4, 1, 'kbnccbbbennbik'], [5, 1, 'kcnbcbbbenengk'], [6, 1, 'kcibbbbeenngik'],
      [7, 1, 'klibbbeeennglk'], [8, 1, 'llgbeeennnghl'], [9, 1, 'lglgneennghll'], [10, 2, 'lllhgnnghlgl'], [11, 2, 'lllmhgghmlll'],
    ],
    head: [
      [0, 4, 'abcccb'], [1, 3, 'bdcccbbgb'], [2, 2, 'kdcccbbengg'], [3, 2, 'knccbbbenng'], [4, 1, 'kbnccbbenlllk'],
      [5, 1, 'kcnbbbbenllBk'], [6, 1, 'kcibbbbenlEBk'], [7, 1, 'klibbbeenlFFl'], [8, 1, 'llgbeeennlFDl'], [9, 2, 'lgneennglDDl'],
    ],
    body: [[10, 3, 'lhgggghmll'], [11, 3, 'lmhggghmll'], [12, 3, 'lmmhghmml'], [13, 3, 'lmhmmhmhl']],
    hem: [
      [[14, 3, 'lmmhmhmml'], [15, 3, 'lmhmmhmll']],
      [[15, 2, 'lmhmhmhmml']],
      [[15, 3, 'lmmhmhmhml']],
    ],
    armRight: [[10, 6, 'bb'], [11, 6, 'gbg'], [12, 6, 'gbg'], [13, 6, 'HH']],
    armLeft: [[10, 6, 'bb'], [11, 6, 'gbg'], [12, 6, 'gbg'], [13, 6, 'HH']],
    swingRight: true,
  },
  priest: {
    pal: {
      P: 'a92f04', q: '8d2108', r: '5f1003', s: 'c83c05', t: 'b13204', u: '6b1502', v: '410303', o: '9d2809', w: '530909', x: '7a190d',
      S: 'e8886b', D: 'de604c', H: 'eb7d65', W: 'd9d6d5', G: '007118', y: 'd47801', Y: 'f49000',
    },
    robe: true,
    armB: (x, y) => y >= 12 && y <= 13 && x >= 12,
    mirrorBack: true,
    back: [
      [2, 4, 'qotssto'], [3, 4, 'qottsto'], [4, 4, 'qoPtsto'], [5, 4, 'qoPtPtq'], [6, 4, 'uqoPPoq'], [7, 4, 'uqqoPoq'],
      [8, 4, 'uuqqoqq'], [9, 4, 'ruuqqqu'], [10, 5, 'uuqquu'],
    ],
    head: [
      [0, 5, 'qPPPq'], [1, 4, 'oPtPquq'], [2, 3, 'oPtstPoqu'], [3, 3, 'oPtstPoqr'], [4, 3, 'qPttPorSS'], [5, 3, 'qPtPPorWG'],
      [6, 3, 'qoPPoqrWG'], [7, 3, 'qoPoqquSS'], [8, 3, 'uqoqqurSD'], [9, 4, 'uqqquvDD'],
    ],
    body: [[10, 4, 'uqoqqvu'], [11, 4, 'uqoPoqu'], [12, 4, 'uqoPoqu'], [13, 4, 'uqPtPqu']],
    hem: [
      [[14, 4, 'uqotPqu'], [15, 4, 'uqosPqu']],
      [[15, 3, 'uqoPsPoqu']],
      [[15, 4, 'uqoPsPqu']],
    ],
    held: [
      [2, 13, 'y'], [3, 13, 'Y'], [4, 12, 'YyY'], [5, 13, 'Y'], [6, 12, 'YyY'], [7, 13, 'Y'], [8, 12, 'YyY'], [9, 13, 'y'],
      [10, 13, 'y'], [11, 13, 'y'], [12, 13, 'y'], [13, 13, 'y'], [14, 13, 'y'], [15, 13, 'y'],
    ],
    armRight: [[10, 6, 'xxw'], [11, 7, 'xxxxwHH'], [12, 9, 'wwwH']],
    armLeft: [[10, 6, 'xx'], [11, 6, 'wxw'], [12, 6, 'wxw'], [13, 6, 'HH']],
  },
  archer: {
    pal: {
      j: '210a05', h: '351713', H: '3b1e1b', m: '432323', S: 'e8886b', D: 'cb503d', E: '8a2d18', W: 'd9d6d5', K: '000000',
      a: '315a51', x: '22413b', z: '19312d', g: '525252',
    },
    armA: (x, y) => x <= 3 && y >= 6,
    armB: (x, y) => x >= 12 && y >= 10,
    mirrorBack: true,
    back: [
      [2, 4, 'jhHHhhHj'], [3, 4, 'hHmHhhhj'], [4, 4, 'hHHhHhhj'], [5, 4, 'DhhHhhjD'], [6, 4, 'DhhjhjhD'], [7, 4, 'DjhhhjjD'],
      [8, 5, 'DjSSjD'], [9, 6, 'aaaa'],
    ],
    head: [
      [0, 5, 'jhhhhhH'], [1, 4, 'jhHHhhhH'], [2, 3, 'jhHHhHhhj'], [3, 3, 'hHmHhhjSS'], [4, 3, 'hHHhhjSSS'], [5, 3, 'hHhjDESWK'],
      [6, 3, 'jhhjDSSWK'], [7, 4, 'jhjDSSSS'], [8, 5, 'jDSSSSD'], [9, 6, 'aDDDa'],
    ],
    body: [[10, 5, 'zaaxxz'], [11, 5, 'zxazxz'], [12, 5, 'zxzxzz'], [13, 5, 'jhHhhj']],
    hem: SIDE_LEGS('m', 'j'),
    held: [
      [5, 13, 'g'], [6, 13, 'mg'], [7, 13, 'm.g'], [8, 13, 'm.g'], [9, 13, 'm.g'], [10, 13, 'm.g'], [11, 13, 'm.g'],
      [12, 13, 'm.g'], [13, 13, 'mg'], [14, 13, 'g'],
    ],
    armRight: [[10, 7, 'aaaaaaaaa'], [11, 7, 'zzzzzz']],
    armLeft: [[10, 6, 'aa'], [11, 6, 'xax'], [12, 6, 'xax'], [13, 6, 'zz']],
  },
}

function side(h, step, facing) {
  const img = blank()
  const dy = step ? 1 : 0
  const right = facing === 'right'
  if (h.held) paint(img, h.pal, h.held, 0, dy)
  paint(img, h.pal, h.hem[step])
  paint(img, h.pal, h.body, 0, dy)
  paint(img, h.pal, h.head, 0, dy)
  const swings = !right || h.swingRight // an arm holding something stays put
  paint(img, h.pal, right ? h.armRight : h.armLeft, swings ? [0, -1, 1][step] : 0, dy)
  return right ? img : mirror(img)
}

export { HEROES, blank, paint, blit, mirror, original }

if (isMain(import.meta.url)) {
  const CYCLE = [0, 1, 0, 2]
  async function sheet(id) {
    const h = HEROES[id]
    const front = await original(id)
    const back = paint(h.mirrorBack ? mirror(front) : blit(blank(), front, 0, 0), h.pal, h.back)
    const backParts = h.mirrorBack ? { ...h, armA: flip(h.armA), armB: flip(h.armB) } : h
    const rows = [
      CYCLE.map((s) => frontal(front, s, h)),
      CYCLE.map((s) => side(h, s, 'left')),
      CYCLE.map((s) => side(h, s, 'right')),
      CYCLE.map((s) => frontal(back, s, backParts)),
    ]
    const buf = Buffer.alloc(64 * 64 * 4)
    rows.forEach((fs, r) => fs.forEach((img, f) => img.forEach((line, y) => line.forEach((p, x) => {
      if (p) buf.set(p, ((r * N + y) * 64 + f * N + x) * 4)
    }))))
    const png = await sharp(buf, { raw: { width: 64, height: 64, channels: 4 } }).png().toBuffer()
    await sharp(png).toFile(`${ROOT}public/assets/heroes/${id}_walk.png`)
    return png
  }

  const tile = await sharp(ROOT + 'public/assets/terrains/crypt/floors.png').extract({ left: 0, top: 0, width: 20, height: 20 }).resize(16, 16, { kernel: 'nearest' }).png().toBuffer()
  async function onFloor(w, h, layers, k, file) {
    const flat = await sharp({ create: { width: w, height: h, channels: 4, background: '#000' } })
      .composite([{ input: tile, tile: true, gravity: 'northwest' }, ...layers]).png().toBuffer()
    await sharp(flat).resize(w * k, h * k, { kernel: 'nearest' }).png().toFile(OUT + file)
  }
  const sheets = []
  for (const id of IDS) {
    sheets.push(await sheet(id))
    await onFloor(64, 64, [{ input: sheets.at(-1) }], 12, `${id}_x12.png`)
  }
  for (let f = 0; f < 4; f++) {
    const layers = []
    for (const [i, png] of sheets.entries()) for (let r = 0; r < 4; r++)
      layers.push({ input: await sharp(png).extract({ left: f * N, top: r * N, width: N, height: N }).toBuffer(), left: r * N, top: i * N })
    await onFloor(64, 48, layers, 10, `trio_${f}.png`)
  }
  console.log('ok')
}
