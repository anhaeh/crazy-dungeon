// Paladin sword attack: rows down, left, right, up x 3 frames (wind-up, strike, recover) of 32x24, feet at the bottom centre.
//   node tools/sprites/gen-paladin-attack.mjs
// The sheet in the repo was retouched by hand afterwards, so this one only goes to the preview folder.
import { isMain, OUT, ROOT, sharp } from './env.mjs'
import * as P from './gen-paladin-walk.mjs'

const { PAL, rgba, blank, paint, mirror, front, back, isShield, isSword, isLegs, isBody, m } = P
Object.assign(PAL, { v: '8a8a98', L: 'b3b1a8' })

const [W, H, OX, OY] = [32, 24, 8, 8] // the 16x16 body sits at (8, 8)
const big = () => Array.from({ length: H }, () => Array(W).fill(null))
const put = (img, x, y, c) => {
  const [px, py] = [Math.round(x) + OX, Math.round(y) + OY]
  if (px >= 0 && px < W && py >= 0 && py < H) img[py][px] = rgba(c)
}
const line = (img, x0, y0, x1, y1, c) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  for (let i = 0; i <= n; i++) put(img, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c)
}
/** Crescent left by the blade: thin and grey where it started (a0), thick and white where the blade is (a1). */
function arc(img, cx, cy, r, a0, a1, dim = false) {
  for (let a = 0; a <= 1; a += 0.01) {
    const rad = ((a0 + (a1 - a0) * a) * Math.PI) / 180
    const thick = dim ? 0.4 : a * 2
    for (let d = 0; d <= thick; d += 0.4)
      put(img, cx + Math.cos(rad) * (r - d), cy + Math.sin(rad) * (r - d), dim ? 'v' : a > 0.6 ? 'W' : a > 0.3 ? 'L' : 'v')
  }
}
const stamp = (img, small, dx = 0, dy = 0) => {
  small.forEach((row, y) => row.forEach((p, x) => {
    const [px, py] = [x + OX + dx, y + OY + dy]
    if (p && px >= 0 && px < W && py >= 0 && py < H) img[py][px] = p
  }))
}

/** Body without the sword; `low` = 1px down with one foot planted. */
function frontalBody(base, parts, low) {
  const img = blank()
  if (!low) return P.blit(img, base, 0, 0, (x, y) => !parts.sword(x, y))
  P.blit(img, base, 0, 0, (x, y) => parts.legs(x, y) && y === 15)
  return P.blit(img, base, 0, 1, (x, y) => !parts.sword(x, y) && !parts.legs(x, y))
}
const FRONT = { sword: isSword, legs: isLegs }
const BACK = { sword: m(isSword), legs: m(isLegs) }

function sideBody(step, shield, shieldDx) {
  const img = blank()
  const dy = step ? 1 : 0
  if (shield === 'far') paint(img, P.SHIELD_FAR, 0, dy)
  paint(img, P.legsSide(step, '8', '5'))
  paint(img, P.BODY_R, 0, dy)
  paint(img, P.HEAD_R, 0, dy)
  if (shield === 'near') paint(img, P.SHIELD_NEAR, shieldDx, dy)
  return img
}

/** Drawn facing right; the left view is mirrored, with the sword arm on the near side. */
function side(facing) {
  const near = facing === 'left'
  const frames = [0, 1, 2].map((f) => {
    const img = big()
    const body = sideBody(f ? 1 : 0, near ? 'far' : 'near', [0, -1, -1][f])
    if (f === 1) arc(img, 11, 9, 11, -85, 0)
    stamp(img, body, [-1, 1, 0][f])
    if (f === 0) {
      if (near) { line(img, 6, 10, 9, 10, '7'); line(img, 9, 9, 12, 9, '6') } else line(img, 11, 9, 12, 9, '3')
      line(img, 13, 6, 11, -6, 'v'); line(img, 12, 7, 14, 7, 'g'); put(img, 13, 8, 'g')
    } else if (f === 1) {
      if (near) { line(img, 7, 11, 12, 11, '7'); line(img, 8, 12, 12, 12, '5') } else line(img, 11, 11, 13, 11, '3')
      line(img, 15, 10, 22, 9, 'v'); line(img, 14, 9, 14, 12, 'g'); put(img, 13, 11, 'g')
    } else {
      if (near) { line(img, 7, 11, 11, 12, '7'); line(img, 8, 12, 11, 13, '5') } else line(img, 11, 12, 12, 12, '3')
      line(img, 14, 12, 20, 15, 'v'); line(img, 13, 11, 12, 14, 'g')
    }
    return img
  })
  return near ? frames.map(mirror) : frames
}

function down() {
  const [a, b, c] = [big(), big(), big()]
  stamp(a, frontalBody(front, FRONT, false))
  line(a, 11, 10, 13, 9, '3'); line(a, 14, 6, 15, -6, 'v'); line(a, 13, 7, 15, 7, 'g'); put(a, 14, 8, 'g')
  stamp(b, frontalBody(front, FRONT, true))
  arc(b, 9, 5, 10, -25, 100)
  line(b, 10, 12, 12, 11, '4'); line(b, 9, 13, 7, 15, 'v'); line(b, 8, 12, 11, 13, 'g')
  stamp(c, frontalBody(front, FRONT, true))
  line(c, 8, 12, 11, 11, '4'); line(c, 6, 13, -1, 15, 'v'); line(c, 7, 11, 7, 14, 'g')
  return [a, b, c]
}

/** The target is behind the hero, so the blade is drawn before the body. */
function up() {
  const [a, b, c] = [big(), big(), big()]
  line(a, 1, 9, -5, 2, 'v'); line(a, 0, 11, 3, 8, 'g'); line(a, 2, 10, 4, 11, '3')
  stamp(a, frontalBody(back, BACK, false))
  arc(b, 7.5, 4, 11, 185, 285)
  line(b, 9, 1, 10, -7, 'v')
  stamp(b, frontalBody(back, BACK, true), 0, -1)
  line(c, 12, 3, 18, -3, 'v'); line(c, 11, 2, 13, 5, 'g')
  stamp(c, frontalBody(back, BACK, true))
  return [a, b, c]
}

export { P, W, H, big, put, line, stamp, frontalBody, FRONT, BACK, sideBody }

if (isMain(import.meta.url)) {
  const rows = [down(), side('left'), side('right'), up()]
  const [SW, SH] = [W * 3, H * 4]
  const buf = Buffer.alloc(SW * SH * 4)
  rows.forEach((fs, r) => fs.forEach((img, f) => img.forEach((l, y) => l.forEach((p, x) => {
    if (p) buf.set(p, ((r * H + y) * SW + f * W + x) * 4)
  }))))
  const png = await sharp(buf, { raw: { width: SW, height: SH, channels: 4 } }).png().toBuffer()
  await sharp(png).toFile(OUT + 'paladin_attack.png')

  const tile = await sharp(ROOT + 'public/assets/terrains/crypt/floors.png').extract({ left: 0, top: 0, width: 20, height: 20 }).resize(16, 16, { kernel: 'nearest' }).png().toBuffer()
  async function onFloor(w, h, layers, k, file) {
    const flat = await sharp({ create: { width: w, height: h, channels: 4, background: '#000' } })
      .composite([{ input: tile, tile: true, gravity: 'northwest' }, ...layers]).png().toBuffer()
    await sharp(flat).resize(w * k, h * k, { kernel: 'nearest' }).png().toFile(OUT + file)
  }
  await onFloor(SW, SH, [{ input: png }], 8, 'attack_x8.png')
  const walkPng = await sharp(OUT + 'paladin_walk.png').png().toBuffer()
  for (let f = 0; f < 4; f++) {
    const layers = []
    for (let r = 0; r < 4; r++) layers.push(f === 3
      ? { input: await sharp(walkPng).extract({ left: 0, top: r * 16, width: 16, height: 16 }).toBuffer(), left: r * W + OX, top: OY }
      : { input: await sharp(png).extract({ left: f * W, top: r * H, width: W, height: H }).toBuffer(), left: r * W, top: 0 })
    await onFloor(W * 4, H, layers, 7, `attack_${f}.png`)
  }
  console.log('ok', SW, SH)
}
