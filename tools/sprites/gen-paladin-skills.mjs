// Paladin skill sheets, frames of 32x24 with the feet at the bottom centre:
// fury_attack (rows down, left, right, up x 5) and heal (one row of 6).
//   node tools/sprites/gen-paladin-skills.mjs
import { OUT, ROOT, sharp } from './env.mjs'
import { BACK, big, FRONT, frontalBody, H, line, P, put, sideBody, stamp, W } from './gen-paladin-attack.mjs'

const { PAL, rgba, blank, front, back, mirror } = P
Object.assign(PAL, { d: '6e0909', D: 'c81414', F: 'ff5a3c', f: 'ffd9c8', y: 'c98a1a', Y: 'ffc93c', q: 'fff3b8', e: '4cd964', E: 'c4ffcf' })

/** Blood-red crescent, brighter and thicker towards the blade. */
function slash(img, cx, cy, r, a0, a1, thick = 2) {
  for (let k = 0; k <= 1; k += 0.006) {
    const a = ((a0 + (a1 - a0) * k) * Math.PI) / 180
    const t = k * thick
    for (let d = 0; d <= t; d += 0.4) put(img, cx + Math.cos(a) * (r - d), cy + Math.sin(a) * (r - d), k > 0.75 && d < t - 0.6 ? 'f' : k > 0.45 ? 'F' : k > 0.2 ? 'D' : 'd')
  }
}
/** Rage glow hugging the body: a red pixel on every empty neighbour. */
function aura(img, c) {
  const solid = img.map((r) => r.map(Boolean))
  solid.forEach((r, y) => r.forEach((s, x) => {
    if (!s && [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([i, j]) => solid[y + j]?.[x + i])) img[y][x] = rgba(c)
  }))
}

function furySide(facing) {
  const near = facing === 'left'
  const shield = near ? 'far' : 'near'
  const arm = (img, y, to) => { if (near) { line(img, 7, y, to - 1, y, '7'); line(img, 8, y + 1, to - 1, y + 1, '5') } else line(img, 11, y, to, y, '3') }
  const frame = (step, dx, shieldDx, glow, before, after) => {
    const img = big()
    stamp(img, sideBody(step, shield, shieldDx), dx)
    aura(img, glow)
    const out = big()
    before?.(out)
    stamp(out, img.map((r) => r), -8, -8)
    after(out)
    return out
  }
  const frames = [
    frame(0, -1, 0, 'D', null, (i) => { arm(i, 10, 12); line(i, 13, 6, 11, -6, 'F'); line(i, 12, 7, 14, 7, 'g'); put(i, 13, 8, 'g') }),
    frame(1, 1, -1, 'd', (i) => slash(i, 11, 9, 11, -85, 5), (i) => { arm(i, 11, 13); line(i, 15, 10, 22, 10, 'v'); line(i, 14, 9, 14, 12, 'g') }),
    frame(1, 1, -1, 'd', (i) => slash(i, 11, 7, 11, 45, -60), (i) => { arm(i, 10, 13); line(i, 15, 7, 18, -1, 'v'); line(i, 13, 7, 16, 9, 'g') }),
    frame(1, 2, -1, 'D', (i) => slash(i, 11, 6, 12, -110, 45, 4), (i) => { arm(i, 11, 14); line(i, 16, 12, 21, 14, 'v'); line(i, 16, 10, 14, 13, 'g') }),
    frame(1, 0, -1, 'd', null, (i) => { arm(i, 11, 12); line(i, 14, 12, 20, 15, 'v'); line(i, 13, 11, 12, 14, 'g') }),
  ]
  return near ? frames.map(mirror) : frames
}

function furyFront(base, parts, up) {
  const frame = (low, glow, before, after, dy = 0) => {
    const b = big()
    stamp(b, frontalBody(base, parts, low), 0, dy)
    aura(b, glow)
    const img = big()
    before?.(img)
    stamp(img, b, -8, -8)
    after?.(img)
    return img
  }
  if (up) return [
    frame(false, 'D', (i) => { line(i, 1, 9, -5, 2, 'F'); line(i, 0, 11, 3, 8, 'g') }),
    frame(true, 'd', (i) => { slash(i, 7.5, 4, 11, 185, 290); line(i, 9, 1, 11, -7, 'v') }, null, -1),
    frame(true, 'd', (i) => { slash(i, 7.5, 4, 11, -5, -110); line(i, 6, 1, 4, -7, 'v') }, null, -1),
    frame(true, 'D', (i) => { slash(i, 7.5, 5, 12.5, 175, 350, 4); line(i, 12, 4, 19, 2, 'v') }, null, -1),
    frame(true, 'd', (i) => { line(i, 12, 3, 18, -3, 'v'); line(i, 11, 2, 13, 5, 'g') }),
  ]
  const lowLeft = (i) => { line(i, 8, 12, 11, 11, '4'); line(i, 6, 13, -1, 15, 'v'); line(i, 7, 11, 7, 14, 'g') }
  return [
    frame(false, 'D', null, (i) => { line(i, 11, 10, 13, 9, '3'); line(i, 14, 6, 15, -6, 'F'); line(i, 13, 7, 15, 7, 'g'); put(i, 14, 8, 'g') }),
    frame(true, 'd', null, (i) => { slash(i, 9, 5, 10, -25, 110); line(i, 10, 12, 12, 11, '4'); line(i, 9, 13, 7, 15, 'v'); line(i, 8, 12, 11, 13, 'g') }),
    frame(true, 'd', null, (i) => { slash(i, 6, 5, 10, 205, 70); line(i, 9, 12, 12, 11, '4'); line(i, 11, 13, 14, 14, 'v'); line(i, 10, 11, 10, 14, 'g') }),
    frame(true, 'D', null, (i) => { slash(i, 7.5, 3, 12, -30, 160, 4); lowLeft(i) }),
    frame(true, 'd', null, lowLeft),
  ]
}

// ---------- heal ----------
const strip = await sharp(ROOT + 'public/assets/sprites/heroes__paladin.png').ensureAlpha().raw().toBuffer()
const praying = blank()
for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = ((2 * 16 + y) * 16 + x) * 4; if (strip[i + 3] >= 128) praying[y][x] = [...strip.subarray(i, i + 3), 255] }
const cross = (i, x, y, c = 'e', m = 'E') => { line(i, x - 1, y, x + 1, y, c); line(i, x, y - 1, x, y + 1, c); put(i, x, y, m) }
const star = (i, x, y, r) => { line(i, x - r, y, x + r, y, 'Y'); line(i, x, y - r, x, y + r, 'Y'); if (r > 1) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put(i, x + a, y + b, 'Y'); put(i, x, y, 'q') }
/** Beams of light falling behind the hero, down to row `to`. */
const beams = (i, to, cols) => { for (const [x, c, from] of cols) line(i, x, from, x, to, c) }
const ring = (i, rx, c) => { for (let a = 0; a < 360; a += 3) put(i, 7.5 + Math.cos(a * Math.PI / 180) * rx, 14 + Math.sin(a * Math.PI / 180) * 1.4, c) }
function heal() {
  const frame = (before, after, blade = 'v', glow) => {
    const b = big()
    stamp(b, frontalBody(praying, FRONT, false))
    if (glow) aura(b, glow)
    line(b, 11, 10, 13, 9, '3'); line(b, 14, 6, 14, -5, blade); line(b, 13, 7, 15, 7, 'g'); put(b, 14, 8, 'g')
    const img = big()
    before?.(img)
    stamp(img, b, -8, -8)
    after?.(img)
    return img
  }
  const wide = [[-3, 'y', -2], [0, 'Y', -6], [4, 'Y', -8], [5, 'q', -8], [9, 'q', -8], [10, 'Y', -8], [18, 'y', -2]]
  const thin = [[0, 'y', -3], [4, 'y', -8], [10, 'y', -8]]
  return [
    frame(null, null),
    frame(null, (i) => star(i, 14, -5, 1), 'q'),
    frame((i) => { beams(i, 11, thin); ring(i, 8, 'y') }, (i) => star(i, 14, -5, 2), 'q'),
    frame((i) => { beams(i, 11, wide); ring(i, 10.5, 'Y') }, (i) => { star(i, 14, -5, 2); cross(i, -5, 9); cross(i, 20, 6) }, 'q', 'Y'),
    frame((i) => { beams(i, 8, thin); ring(i, 11.5, 'y') }, (i) => { star(i, 14, -5, 1); cross(i, -5, 4); cross(i, 20, 1); cross(i, 2, -4) }, 'q'),
    frame(null, (i) => { cross(i, -5, -1, 'e', 'e'); put(i, 20, -4, 'e'); put(i, 2, -7, 'e'); put(i, 17, 9, 'Y'); put(i, -1, 11, 'Y') }),
  ]
}

const sheets = {
  fury_attack: [furyFront(front, FRONT), furySide('left'), furySide('right'), furyFront(back, BACK, true)],
  heal: [heal()],
}
const MS = { fury_attack: [90, 70, 70, 120, 80], heal: [100, 100, 140, 140, 120, 100] }
const tile = await sharp(ROOT + 'public/assets/terrains/crypt/floors.png').extract({ left: 0, top: 0, width: 20, height: 20 }).resize(16, 16, { kernel: 'nearest' }).png().toBuffer()
const onFloor = async (w, h, layers, k) => sharp(await sharp({ create: { width: w, height: h, channels: 4, background: '#000' } })
  .composite([{ input: tile, tile: true, gravity: 'northwest' }, ...layers]).png().toBuffer()).resize(w * k, h * k, { kernel: 'nearest' }).png().toBuffer()
for (const [id, rows] of Object.entries(sheets)) {
  const [sw, sh] = [W * rows[0].length, H * rows.length]
  const buf = Buffer.alloc(sw * sh * 4)
  rows.forEach((fs, r) => fs.forEach((img, f) => img.forEach((l, y) => l.forEach((p, x) => { if (p) buf.set(p, ((r * H + y) * sw + f * W + x) * 4) }))))
  const png = await sharp(buf, { raw: { width: sw, height: sh, channels: 4 } }).png().toBuffer()
  await sharp(png).toFile(`${ROOT}public/assets/heroes/paladin_${id}.png`)
  await sharp(await onFloor(sw, sh, [{ input: png }], 7)).toFile(`${OUT}${id}_x7.png`)
  const idle = (r) => sharp(`${ROOT}public/assets/heroes/paladin_walk.png`).extract({ left: 0, top: r * 16, width: 16, height: 16 }).toBuffer()
  const frames = []
  for (let f = 0; f <= rows[0].length; f++) {
    const layers = []
    for (let r = 0; r < rows.length; r++) layers.push(f === rows[0].length ? { input: await idle(r), left: r * W + 8, top: 8 }
      : { input: await sharp(png).extract({ left: f * W, top: r * H, width: W, height: H }).toBuffer(), left: r * W, top: 0 })
    frames.push(await onFloor(W * rows.length, H, layers, 8))
  }
  await sharp(frames, { join: { animated: true } }).gif({ delay: [...MS[id], 700], loop: 0 }).toFile(`${OUT}${id}_preview.gif`)
}
console.log('ok')
