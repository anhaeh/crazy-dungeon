// Builds the paladin walk charset: 4 rows (down, left, right, up) x 4 frames of 16x16.
//   node tools/sprites/gen-paladin-walk.mjs
// The sheet in the repo was retouched by hand afterwards, so this one only goes to the preview folder.
import { isMain, OUT, ROOT, sharp } from './env.mjs'
const N = 16

// Ramp taken from the original sprite's colours.
const PAL = {
  0: '000000', 1: '111111', 2: '1b1b1b', 3: '242424', 4: '2c2c2c', 5: '353535', 6: '404040',
  7: '4b4b4b', 8: '585858', 9: '6a6a6a', A: '7a7a7a',
  s: '5d5d6a', g: '00010f', R: 'e8886b', r: 'de604c', W: 'd9d6d5', m: '210a05', n: '351713',
}
const rgba = (c) => [0, 2, 4].map((i) => parseInt(PAL[c].slice(i, i + 2), 16)).concat(255)

const blank = () => Array.from({ length: N }, () => Array(N).fill(null))
/** Paints `[row, col, 'chars']` runs; '.' leaves the pixel alone. */
function paint(img, runs, dx = 0, dy = 0) {
  for (const [y, x, str] of runs)
    [...str].forEach((c, i) => {
      if (c === '.') return
      const [px, py] = [x + i + dx, y + dy]
      if (px >= 0 && px < N && py >= 0 && py < N) img[py][px] = rgba(c)
    })
  return img
}
/** Copies the pixels of `src` accepted by `pick` onto `dst`, shifted. */
function blit(dst, src, dx = 0, dy = 0, pick = () => true) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!src[y][x] || !pick(x, y)) continue
    const [px, py] = [x + dx, y + dy]
    if (px >= 0 && px < N && py >= 0 && py < N) dst[py][px] = src[y][x]
  }
  return dst
}
const mirror = (img) => img.map((row) => [...row].reverse())

// ---------- original front frame ----------
const raw = await sharp(ROOT + 'public/assets/sprites/heroes__paladin.png').ensureAlpha().raw().toBuffer()
const front = blank()
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const i = (y * N + x) * 4
  if (raw[i + 3] >= 128) front[y][x] = [...raw.subarray(i, i + 3), 255]
}
const isShield = (x, y) => x <= 3 && y >= 8
const isSword = (x, y) => x >= 13 || (x === 12 && y >= 10)
const isLegs = (x, y) => y >= 14 && x >= 4 && x <= 11
const isBody = (x, y) => !isShield(x, y) && !isSword(x, y) && !isLegs(x, y)

/** Front/back walk: on a step the body sinks 1px, one foot is lifted and the arms swing in opposition. */
function frontal(base, step, parts) {
  const img = blank()
  if (step === 0) return blit(img, base)
  const planted = step === 1 ? (x) => x >= 8 : (x) => x < 8
  blit(img, base, 0, 0, (x, y) => parts.legs(x, y) && y === 15 && planted(x))
  blit(img, base, 0, 1, parts.body)
  blit(img, base, 0, step === 1 ? 1 : 0, parts.a)
  blit(img, base, 0, step === 1 ? 0 : 1, parts.b)
  return img
}

// ---------- back ----------
const back = mirror(front)
for (let y = 0; y <= 9; y++) for (let x = 3; x <= 12; x++) back[y][x] = null
paint(back, [
  [0, 5, '344432'],
  [1, 4, '35678643'],
  [2, 4, '479A9754'],
  [3, 3, '3589A97643'],
  [4, 3, '3578987543'],
  [5, 3, '3467876543'],
  [6, 3, '2456765432'],
  [7, 3, '3222222223'],
  [8, 4, '24566432'],
  [9, 4, '13455321'],
])
const m = (f) => (x, y) => f(15 - x, y)

// ---------- side, facing right (shield arm is the near one) ----------
const HEAD_R = [
  [0, 5, '34443'],
  [1, 4, '3567864'],
  [2, 4, '479A975'],
  [3, 3, '3589A9764'],
  [4, 3, '357898653'],
  [5, 3, '346775WRR'],
  [6, 3, '3456642RR'],
  [7, 3, '2345532RR'],
  [8, 4, '234432rr'],
  [9, 4, '1233221'],
]
const BODY_R = [
  [10, 5, '234432'],
  [11, 5, '234432'],
  [12, 5, '123321'],
  [13, 5, '0mnnm0'],
]
const SWORD_R = [
  [3, 14, 's'], [4, 14, 's'], [5, 14, 's'], [6, 14, 's'], [7, 14, 's'], [8, 14, 's'], [9, 14, 's'],
  [10, 11, '3g.s'], [11, 11, '23gs'], [12, 13, '1g'],
]
const SHIELD_NEAR = [
  [9, 5, '67776'],
  [10, 5, '75557'],
  [11, 5, '75957'],
  [12, 5, '65556'],
  [13, 6, '656'],
  [14, 7, '6'],
]
// Far shield seen edge-on, and the near sword arm, for the left-facing view (drawn facing right, then mirrored).
const SHIELD_FAR = [[9, 11, '4'], [10, 10, '354'], [11, 10, '354'], [12, 10, '354'], [13, 10, '35'], [14, 10, '3']]
const SWORD_ARM_NEAR = [[10, 6, '5775'], [11, 7, '46654gg'], [12, 8, '222']]
const legsSide = (step, near, far) =>
  step === 0 ? [[14, 6, far + near + near + far], [15, 6, far + near + near + near]]
    : step === 1 ? [[15, 4, far + far], [15, 10, near + near]]
      : [[15, 4, near + near], [15, 10, far + far]]

function sideRight(step) {
  const img = blank()
  const dy = step ? 1 : 0
  const swing = [0, -1, 1][step]
  paint(img, SWORD_R, 0, dy)
  paint(img, legsSide(step, '8', '5'))
  paint(img, BODY_R, 0, dy)
  paint(img, HEAD_R, 0, dy)
  return paint(img, SHIELD_NEAR, swing, dy)
}
function sideLeft(step) {
  const img = blank()
  const dy = step ? 1 : 0
  paint(img, SHIELD_FAR, step === 1 ? 1 : 0, dy)
  paint(img, SWORD_R, 0, dy)
  paint(img, legsSide(step, '8', '5'))
  paint(img, BODY_R, 0, dy)
  paint(img, HEAD_R, 0, dy)
  paint(img, SWORD_ARM_NEAR, 0, dy)
  return mirror(img)
}

export {
  PAL, rgba, blank, paint, blit, mirror, front, back, isShield, isSword, isLegs, isBody, m,
  HEAD_R, BODY_R, SHIELD_NEAR, SHIELD_FAR, legsSide,
}

if (isMain(import.meta.url)) {
  const CYCLE = [0, 1, 0, 2]
  const rows = [
    CYCLE.map((s) => frontal(front, s, { body: isBody, legs: isLegs, a: isShield, b: isSword })),
    CYCLE.map(sideLeft),
    CYCLE.map(sideRight),
    CYCLE.map((s) => frontal(back, s, { body: m(isBody), legs: m(isLegs), a: m(isSword), b: m(isShield) })),
  ]

  const sheet = Buffer.alloc(64 * 64 * 4)
  rows.forEach((frames, r) => frames.forEach((img, f) => img.forEach((line, y) => line.forEach((p, x) => {
    if (p) sheet.set(p, ((r * N + y) * 64 + f * N + x) * 4)
  }))))
  const png = await sharp(sheet, { raw: { width: 64, height: 64, channels: 4 } }).png().toBuffer()
  await sharp(png).toFile(OUT + 'paladin_walk.png')

  // ---------- previews over the real cave floor ----------
  const tile = await sharp(ROOT + 'public/assets/terrains/cave/floors.png').extract({ left: 0, top: 0, width: 20, height: 20 }).resize(16, 16, { kernel: 'nearest' }).png().toBuffer()
  const floor = (w, h) => sharp({ create: { width: w, height: h, channels: 4, background: '#000' } })
    .composite([{ input: tile, tile: true, gravity: 'northwest' }]).png().toBuffer()
  const big = async (buf, k) => {
    const { width, height } = await sharp(buf).metadata()
    return sharp(buf).resize(width * k, height * k, { kernel: 'nearest' }).png().toBuffer()
  }
  await sharp(await big(await sharp(await floor(64, 64)).composite([{ input: png }]).png().toBuffer(), 12)).toFile(OUT + 'sheet_x12.png')
  for (let f = 0; f < 4; f++) {
    const layers = []
    for (let r = 0; r < 4; r++)
      layers.push({ input: await sharp(png).extract({ left: f * N, top: r * N, width: N, height: N }).toBuffer(), left: r * N, top: 0 })
    await sharp(await big(await sharp(await floor(64, 16)).composite(layers).png().toBuffer(), 10)).toFile(`${OUT}walk_${f}.png`)
  }
  console.log('ok')
}
