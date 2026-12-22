// Attack sheets of the wizard, priest and archer, laid out like the paladin's:
// rows down, left, right, up x 3 frames (wind-up, strike, recover) of 32x24, feet at the bottom centre.
//   node tools/sprites/gen-heroes-attack.mjs
import { isMain, OUT, ROOT, sharp } from './env.mjs'
import { blank, blit, HEROES, mirror, original, paint } from './gen-heroes-walk.mjs'

const [W, H, OX, OY] = [32, 24, 8, 8]
const C = {
  Y: 'f49000', y: 'd47801', q: 'fff0a0', // gold
  0: 'ffffff', 1: 'a8ecff', 2: '3fa9f5', 3: '1d57b0', // magic
  g: '7a7a7a', m: '5a3030', t: 'c99a5b', w: 'e6e2dc', // bow, string, arrow
  a: '315a51', x: '22413b', S: 'e8886b', H: 'e8856a', b: '1f4537', c: '315a51', r: '7a190d', u: '530909',
}
const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(255)
const big = () => Array.from({ length: H }, () => Array(W).fill(null))
const raw = (img, x, y, p) => { const [a, b] = [Math.round(x) + OX, Math.round(y) + OY]; if (a >= 0 && a < W && b >= 0 && b < H) img[b][a] = p }
const put = (img, x, y, c) => raw(img, x, y, hex(C[c]))
const line = (img, x0, y0, x1, y1, c) => {
  const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= n; i++) put(img, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c)
}
const art = (img, x, y, rows) => rows.forEach((s, j) => [...s].forEach((c, i) => c !== '.' && put(img, x + i, y + j, c)))
const stamp = (img, small, dx = 0, dy = 0) => small.forEach((r, y) => r.forEach((p, x) => p && raw(img, x + dx, y + dy, p)))
const arc = (img, cx, cy, r, a0, a1, cols) => {
  for (let k = 0; k <= 1; k += 0.01) {
    const a = ((a0 + (a1 - a0) * k) * Math.PI) / 180
    for (let d = 0; d <= k * 2; d += 0.4) put(img, cx + Math.cos(a) * (r - d), cy + Math.sin(a) * (r - d), cols[Math.min(2, Math.floor(k * 3))])
  }
}
/** Planted stance: everything but the bottom row sinks 1px. */
const low = (src) => blit(blit(blank(), src, 0, 0, (_x, y) => y === 15), src, 0, 1, (_x, y) => y <= 13)
const body = (h, step) => {
  const img = blank(), dy = step ? 1 : 0
  paint(img, h.pal, h.hem[step])
  paint(img, h.pal, h.body, 0, dy)
  return paint(img, h.pal, h.head, 0, dy)
}
const without = (src, pick, fill = () => null) => src.map((r, y) => r.map((p, x) => (p && pick(x, y, p) ? fill(x, y) : p)))
/** Frames of one view: `back` things go behind the body, `front` ones over it. */
const view = (bodies, back, front) => bodies.map(([b, dx = 0, dy = 0], f) => {
  const img = big()
  back?.[f]?.(img)
  stamp(img, b, dx, dy)
  front?.[f]?.(img)
  return img
})

const ORB1 = ['.2.', '202', '.2.']
const ORB2 = ['..33..', '.3223.', '321123', '321123', '.3223.', '..33..']
const ORB3 = ['..3333..', '.322223.', '32211223', '32100123', '32100123', '32211223', '.322223.', '..3333..']
const SPARKS = ['..2...1.', '1.....2.', '...3....', '.2....3.', '....1...', '3.....2.', '..1.....']

function wizard(h, front) {
  const back = paint(blit(blank(), front, 0, 0), h.pal, h.back)
  const noHands = (s) => without(s, (x, y) => y === 13 && (x <= 3 || x >= 12))
  const [F, B] = [noHands(front), noHands(back)]
  const right = view([[body(h, 0), -1], [body(h, 1), 1], [body(h, 1)]], null, [
    (i) => { art(i, 5, 11, ['bccb', '.bbccc', '...bb']); art(i, 11, 12, ['HH']); art(i, 12, 9, ORB1) },
    (i) => { art(i, 6, 10, ['bccccc', '.bbbbbb', '...bb']); art(i, 12, 10, ['HH', '.H']); art(i, 15, 7, ORB3); put(i, 14, 7, '2'); put(i, 13, 14, '3') },
    (i) => { art(i, 5, 11, ['bcccc', '.bbbbb', '...b']); art(i, 11, 12, ['HH']); art(i, 15, 7, SPARKS) },
  ])
  const down = view([[F], [low(F)], [low(F)]], null, [
    (i) => { art(i, 4, 11, ['HH....HH']); art(i, 6, 10, ['.22.', '2002', '2002', '.22.']) },
    (i) => { art(i, 2, 12, ['HH........HH']); art(i, 5, 10, ORB2); art(i, 7, 12, ['00', '00']) },
    (i) => { art(i, 2, 13, ['HH........HH']); art(i, 4, 11, SPARKS.slice(0, 5)) },
  ])
  const up = view([[B], [B, 0, -1], [low(B)]], [
    (i) => art(i, 5, -5, ORB2),
    (i) => art(i, 4, -8, ORB3),
    (i) => art(i, 4, -7, SPARKS),
  ], [
    (i) => { art(i, 1, 8, ['HH..........HH']) },
    (i) => { art(i, 0, 4, ['HH............HH']) },
    (i) => { art(i, 1, 10, ['HH..........HH']) },
  ])
  return [down, right.map(mirror), right, up]
}

const SUN = ['Y.Y.Y', '.YqY.', 'Yq.qY', '.YqY.', 'Y.Y.Y']
const staff = (i, x0, y0, x1, y1) => { // butt to centre of the sun
  line(i, x0, y0, x1, y1, 'y')
  art(i, x1 - 2, y1 - 2, SUN)
}
function priest(h, front) {
  const gold = ([r, g, b]) => r >= 0xc0 && g >= 0x5a && b < 0x12
  const F = without(front, (x, _y, p) => x <= 5 && gold(p), (x, y) => (x >= 4 && y <= 9 ? hex('9d2809') : null))
  const B = paint(mirror(F), h.pal, h.back)
  const A = ['y', 'Y', 'q']
  const right = view([[body(h, 0), -1], [body(h, 1), 1], [body(h, 1)]], [
    null, (i) => arc(i, 10, 8, 12, -85, 0, A), null,
  ], [
    (i) => { staff(i, 13, 13, 13, -5); art(i, 6, 10, ['rrr', '.rrru']); art(i, 11, 10, ['HHH']) },
    (i) => { staff(i, 12, 11, 20, 10); art(i, 7, 11, ['rrrr', '.uuu']); art(i, 11, 11, ['HH']) },
    (i) => { staff(i, 11, 12, 18, 13); art(i, 6, 11, ['rrr', '.uuu']); art(i, 10, 12, ['HH']) },
  ])
  const down = view([[F], [low(F)], [low(F)]], null, [
    (i) => { staff(i, 2, 13, 2, -5); art(i, 1, 10, ['HH']) },
    (i) => { arc(i, 7, 4, 10, 195, 95, A); staff(i, 4, 10, 8, 13); art(i, 3, 9, ['HH']) },
    (i) => { staff(i, 4, 11, 16, 13); art(i, 5, 11, ['HH']) },
  ])
  const up = view([[B], [B, 0, -1], [low(B)]], [
    (i) => staff(i, 13, 13, 13, -5),
    (i) => { arc(i, 8, 5, 12, -10, -85, A); staff(i, 11, 5, 7, -5) },
    (i) => staff(i, 7, 3, -1, -2),
  ], [(i) => art(i, 13, 10, ['HH']), null, null])
  return [down, right.map(mirror), right, up]
}

function archer(h, front) {
  const arms = (x, y) => (x <= 3 && y >= 6) || (x >= 12 && y >= 10)
  const F = without(front, arms)
  const B = paint(mirror(F), h.pal, h.back)
  /** Bow seen from the side, stave at `x`; `pull` = where the string is drawn to. */
  const bow = (i, x, y, pull) => {
    if (pull !== undefined) { line(i, x - 2, y - 5, pull, y, 'm'); line(i, pull, y, x - 2, y + 5, 'm') } else line(i, x - 2, y - 4, x - 2, y + 4, 'm')
    line(i, x, y - 3, x, y + 3, 'g')
    for (const s of [-1, 1]) { put(i, x - 1, y + 4 * s, 'g'); put(i, x - 2, y + 5 * s, 'g') }
  }
  /** Bow seen from behind or in front, lying across; `dir` = where it points (1 down, -1 up). */
  const flatBow = (i, y, dir, pull) => {
    if (pull !== undefined) { line(i, 2, y - 2 * dir, 7, pull, 'm'); line(i, 13, y - 2 * dir, 8, pull, 'm') } else line(i, 2, y - 2 * dir, 13, y - 2 * dir, 'm')
    line(i, 4, y, 11, y, 'g')
    for (const x of [3, 12]) put(i, x, y - dir, 'g')
    for (const x of [2, 13]) put(i, x, y - 2 * dir, 'g')
  }
  const right = view([[body(h, 0), -1], [body(h, 1)], [body(h, 0)]], null, [
    (i) => { bow(i, 17, 10, 9); line(i, 9, 10, 17, 10, 't'); put(i, 18, 10, 'w'); put(i, 19, 10, 'w'); art(i, 11, 11, ['aaaaa', 'xxx..']); put(i, 16, 11, 'S'); art(i, 4, 10, ['aaaa', '.xx.']); put(i, 8, 10, 'S') },
    (i) => { bow(i, 16, 10); line(i, 17, 10, 21, 10, 't'); put(i, 22, 10, 'w'); put(i, 23, 10, 'w'); put(i, 17, 9, 'w'); put(i, 17, 11, 'w'); art(i, 10, 11, ['aaaaa', 'xxx..']); put(i, 15, 11, 'S'); art(i, 4, 11, ['aaa', '.xx']); put(i, 3, 11, 'S') },
    (i) => { bow(i, 15, 10); art(i, 8, 11, ['aaaaa', 'xxx..']); put(i, 13, 11, 'S'); art(i, 5, 11, ['aa', 'xa', 'xS']) },
  ])
  const down = view([[F], [low(F)], [F]], null, [
    (i) => { flatBow(i, 14, 1, 10); line(i, 7, 10, 7, 14, 't'); put(i, 7, 15, 'w'); art(i, 3, 10, ['aa', 'xa', '.x']); art(i, 9, 10, ['Saaa', '.xx.']); put(i, 5, 13, 'S') },
    (i) => { flatBow(i, 13, 1); line(i, 7, 12, 7, 14, 't'); put(i, 7, 15, 'w'); put(i, 6, 12, 'w'); put(i, 8, 12, 'w'); art(i, 3, 10, ['aa', 'xa', '.x']); art(i, 11, 10, ['aaa', '.xS']); put(i, 5, 13, 'S') },
    (i) => { flatBow(i, 13, 1); art(i, 3, 10, ['aa', 'xa', '.x']); art(i, 11, 10, ['aa', 'ax', 'x.']); put(i, 5, 13, 'S'); put(i, 10, 13, 'S') },
  ])
  const up = view([[B], [B], [B]], [
    (i) => { flatBow(i, -3, -1, 2); line(i, 7, 1, 7, -4, 't'); put(i, 7, -5, 'w') },
    (i) => { flatBow(i, -3, -1); line(i, 7, -4, 7, -6, 't'); put(i, 7, -7, 'w'); put(i, 7, -8, 'w'); put(i, 6, -4, 'w'); put(i, 8, -4, 'w') },
    (i) => flatBow(i, -2, -1),
  ], [
    (i) => { art(i, 2, 9, ['.aa', 'aax', 'xx.']); art(i, 11, 8, ['.aa', 'aax', 'xx.']) },
    (i) => { art(i, 2, 9, ['.aa', 'aax', 'xx.']); art(i, 11, 9, ['aaS', 'xx.']) },
    (i) => { art(i, 3, 10, ['aa', 'xa', 'xx']); art(i, 11, 10, ['aa', 'ax', 'xx']) },
  ])
  return [down, right.map(mirror), right, up]
}

export { C, hex, W, H, big, put, line, art, stamp, low, body, without, view, staff, ORB1, ORB2 }

if (isMain(import.meta.url)) {
  const [SW, SH] = [W * 3, H * 4]
  const tile = await sharp(ROOT + 'public/assets/terrains/crypt/floors.png').extract({ left: 0, top: 0, width: 20, height: 20 }).resize(16, 16, { kernel: 'nearest' }).png().toBuffer()
  async function onFloor(w, h, layers, k) {
    const flat = await sharp({ create: { width: w, height: h, channels: 4, background: '#000' } }).composite([{ input: tile, tile: true, gravity: 'northwest' }, ...layers]).png().toBuffer()
    return sharp(flat).resize(w * k, h * k, { kernel: 'nearest' }).png().toBuffer()
  }
  const sheets = {}
  for (const [id, draw] of Object.entries({ wizard, priest, archer })) {
    const buf = Buffer.alloc(SW * SH * 4)
    draw(HEROES[id], await original(id)).forEach((fs, r) => fs.forEach((img, f) => img.forEach((l, y) => l.forEach((p, x) => { if (p) buf.set(p, ((r * H + y) * SW + f * W + x) * 4) }))))
    sheets[id] = await sharp(buf, { raw: { width: SW, height: SH, channels: 4 } }).png().toBuffer()
    await sharp(sheets[id]).toFile(`${ROOT}public/assets/heroes/${id}_attack.png`)
  }
  const ids = Object.keys(sheets)
  await sharp(await onFloor(SW * 3, SH, ids.map((id, i) => ({ input: sheets[id], left: i * SW, top: 0 })), 5)).toFile(`${OUT}attacks_x5.png`)
  const cut = (src, left, top, width, height) => sharp(src).extract({ left, top, width, height }).toBuffer()
  const frames = []
  for (let f = 0; f < 4; f++) {
    const layers = []
    for (const [k, id] of ids.entries()) for (let r = 0; r < 4; r++) layers.push(f === 3
      ? { input: await cut(`${ROOT}public/assets/heroes/${id}_walk.png`, 0, r * 16, 16, 16), left: r * W + OX, top: k * H + OY }
      : { input: await cut(sheets[id], f * W, r * H, W, H), left: r * W, top: k * H })
    frames.push(await onFloor(W * 4, H * 3, layers, 6))
  }
  await sharp(frames, { join: { animated: true } }).gif({ delay: [60, 120, 80, 700], loop: 0 }).toFile(`${OUT}attacks_preview.gif`)
  console.log('ok')
}
