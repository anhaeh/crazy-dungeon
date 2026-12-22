// Goblin and Imp attack sheets: rows down, left, right, up x 3 frames (wind-up, strike, recover) of 32x24, feet at the bottom centre.
//   node tools/sprites/gen-goblin-imp-attacks.mjs
import { OUT, ROOT, sharp } from './env.mjs'
import { poses } from './monster-parts.mjs'
const [W, H, OX, OY] = [32, 24, 8, 8]
const C = { v: '55555e', L: 'a4a4b0', W: 'e6e6ee', h: '3a2a10', g: '007a00', G: '00d818', q: 'c8ffc0', S: '4c7e34' }
const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(255)
const big = () => Array.from({ length: H }, () => Array(W).fill(null))
const raw = (i, x, y, p) => { const [a, b] = [Math.round(x) + OX, Math.round(y) + OY]; if (a >= 0 && a < W && b >= 0 && b < H) i[b][a] = p }
const put = (i, x, y, c) => raw(i, x, y, hex(C[c]))
const line = (i, x0, y0, x1, y1, c) => { const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) put(i, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c) }
const mirror = (img) => img.map((r) => [...r].reverse())
const stamp = (i, src, dx, dy, pick = () => true) => src.forEach((r, y) => r.forEach((p, x) => p && pick(x, y) && raw(i, x + dx, y + dy, p)))
async function first(id) {
  const b = await sharp(`${ROOT}public/assets/sprites/monsters__${id}.png`).ensureAlpha().raw().toBuffer()
  return Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => { const i = (y * 16 + x) * 4; return b[i + 3] < 128 ? null : [...b.subarray(i, i + 3), 255] }))
}
const arc = (i, cx, cy, r, a0, a1) => {
  for (let k = 0; k <= 1; k += 0.008) {
    const a = ((a0 + (a1 - a0) * k) * Math.PI) / 180
    for (let d = 0; d <= k * 2; d += 0.4) put(i, cx + Math.cos(a) * (r - d), cy + Math.sin(a) * (r - d), k > 0.6 ? 'W' : k > 0.3 ? 'L' : 'v')
  }
}

function goblin(src, p) {
  const noSword = (img) => img.map((r) => r.map((p) => (p && p[0] === 0x28 && p[1] === 0x28 && p[2] === 0x28 ? null : p)))
  let body = noSword(src)
  /** Curved blade from the hilt (x0, y0) to the tip, bulging towards (bx, by). */
  const blade = (i, x0, y0, x1, y1, bx, by) => {
    const [mx, my] = [(x0 + x1) / 2 + bx, (y0 + y1) / 2 + by]
    const [tx, ty] = Math.abs(x1 - x0) > Math.abs(y1 - y0) ? [0, -1] : [-1, 0]
    line(i, mx + tx, my + ty, (mx + x1 * 2) / 3 + tx, (my + y1 * 2) / 3 + ty, 'v')
    line(i, x0, y0, mx, my, 'v'); line(i, mx, my, x1, y1, 'v')
    line(i, mx, my, (mx + x1) / 2, (my + y1) / 2, 'L'); put(i, x1, y1, 'W'); put(i, x0, y0, 'h')
  }
  /** Crouched: the upper body sinks onto the boots. */
  const crouch = (i, dx) => { stamp(i, body, dx, 0, (_x, y) => y >= 14); stamp(i, body, dx, 1, (_x, y) => y < 14) }
  const make = (fn) => { const i = big(); fn(i); return i }
  const side = () => [
    make((i) => { stamp(i, body, -1, 0); line(i, 11, 9, 13, 7, 'S'); blade(i, 13, 6, 9, -5, 3, 0) }),
    make((i) => { arc(i, 12, 8, 11, -90, 20); crouch(i, 2); line(i, 13, 11, 15, 11, 'S'); blade(i, 16, 11, 22, 12, 0, 1) }),
    make((i) => { stamp(i, body, 1, 0); line(i, 12, 11, 14, 12, 'S'); blade(i, 14, 12, 20, 15, 0, 1) }),
  ]
  const down = [
    make((i) => { stamp(i, body, 0, 0); line(i, 12, 9, 13, 7, 'S'); blade(i, 13, 6, 10, -5, 3, 0) }),
    make((i) => { crouch(i, 0); arc(i, 8, 4, 11, -30, 115); line(i, 11, 11, 9, 12, 'S'); blade(i, 8, 12, 2, 15, -1, 0) }),
    make((i) => { crouch(i, 0); line(i, 11, 11, 8, 12, 'S'); blade(i, 7, 12, 0, 14, 0, 1) }),
  ]
  body = mirror(noSword(p.up)) // drawn with the sword on the right, then mirrored: from behind it is on the other side
  const up = [
    make((i) => { stamp(i, body, 0, 0); line(i, 12, 10, 14, 10, 'S'); blade(i, 14, 10, 20, 4, 1, 1) }),
    make((i) => { arc(i, 8, 3, 11, 0, -110); blade(i, 11, 0, 6, -7, 1, 0); stamp(i, body, 0, -2); line(i, 12, 7, 12, 2, 'S') }),
    make((i) => { blade(i, 4, 1, -3, -4, 1, -1); stamp(i, body, 0, -1); line(i, 3, 6, 4, 2, 'S') }),
  ]
  body = noSword(p.right)
  const right = side()
  body = noSword(p.leftAsRight)
  return [down, side().map(mirror), right, up.map(mirror)]
}

function imp(src, p) {
  const front = (x, y) => (x <= 3 || x >= 12) && y <= 11
  let [body, wing] = [src, front]
  /** Wings `w` px up (negative) or down from their place. */
  const fly = (i, dx, dy, w) => { stamp(i, body, dx, dy + w, wing); stamp(i, body, dx, dy, (x, y) => !wing(x, y)) }
  /** Three curved claw marks, thick in the middle, running from (x, y) along (vx, vy) and spaced by (sx, sy). */
  const claws = (i, x, y, vx, vy, sx, sy, fade) => {
    for (let c = 0; c < 3; c++) for (let k = 0; k <= 1; k += 0.02) {
      const bow = Math.sin(k * Math.PI) * 1.5, n = Math.hypot(vx, vy)
      const [px, py] = [x + c * sx + vx * k + (vy / n) * bow, y + c * sy + vy * k - (vx / n) * bow]
      if (fade) { if (k > 0.55) put(i, px, py, k > 0.8 ? 'G' : 'g'); continue }
      if (k > 0.2 && k < 0.8) put(i, px + (sx ? 1 : 0), py + (sx ? 0 : 1), 'g')
      put(i, px, py, k > 0.25 && k < 0.85 ? 'q' : 'G')
    }
  }
  const make = (fn) => { const i = big(); fn(i); return i }
  const side = () => [
    make((i) => fly(i, -2, -2, -2)),
    make((i) => { fly(i, 2, 0, 1); claws(i, 17, 0, -3, 12, 3, 1) }),
    make((i) => { fly(i, 1, -1, 0); claws(i, 17, 0, -3, 12, 3, 1, true) }),
  ]
  const down = [
    make((i) => fly(i, 0, -5, -2)),
    make((i) => { fly(i, 0, -1, 1); claws(i, 5, 9, -3, 6, 4, 0) }),
    make((i) => { fly(i, 0, -2, 0); claws(i, 5, 9, -3, 6, 4, 0, true) }),
  ]
  body = p.up
  const up = [
    make((i) => fly(i, 0, 0, -1)),
    make((i) => { fly(i, 0, -2, 2); claws(i, 6, -8, -3, 9, 4, 0) }),
    make((i) => { fly(i, 0, -1, 0); claws(i, 6, -8, -3, 9, 4, 0, true) }),
  ]
  body = p.right
  wing = (x, y) => x <= 5 && y <= 12
  const right = side()
  return [down, right.map(mirror), right, up]
}

const MS = { Goblin: [100, 130, 90], Imp: [100, 120, 90] }
const tile = await sharp(ROOT + 'public/assets/terrains/crypt/floors.png').extract({ left: 0, top: 0, width: 20, height: 20 }).resize(16, 16, { kernel: 'nearest' }).png().toBuffer()
const onFloor = async (w, h, layers, k) => sharp(await sharp({ create: { width: w, height: h, channels: 4, background: '#000' } })
  .composite([{ input: tile, tile: true, gravity: 'northwest' }, ...layers]).png().toBuffer()).resize(w * k, h * k, { kernel: 'nearest' }).png().toBuffer()
for (const [id, make] of Object.entries({ Goblin: goblin, Imp: imp })) {
  const src = await first(id), rows = make(src, await poses(id, 'shield')), [sw, sh] = [W * 3, H * 4], buf = Buffer.alloc(sw * sh * 4)
  rows.forEach((fs, r) => fs.forEach((img, f) => img.forEach((l, y) => l.forEach((p, x) => { if (p) buf.set(p, ((r * H + y) * sw + f * W + x) * 4) }))))
  const png = await sharp(buf, { raw: { width: sw, height: sh, channels: 4 } }).png().toBuffer()
  await sharp(png).toFile(`${ROOT}public/assets/monsters/${id}_attack.png`)
  await sharp(await onFloor(sw, sh, [{ input: png }], 8)).toFile(`${OUT}${id}_attack_x8.png`)
  const idle = await sharp(`${ROOT}public/assets/sprites/monsters__${id}.png`).extract({ left: 0, top: 0, width: 16, height: 16 }).toBuffer()
  const frames = []
  for (let f = 0; f < 4; f++) {
    const layers = []
    for (let r = 0; r < 4; r++) layers.push(f === 3 ? { input: idle, left: r * W + 8, top: 8 }
      : { input: await sharp(png).extract({ left: f * W, top: r * H, width: W, height: H }).toBuffer(), left: r * W, top: 0 })
    frames.push(await onFloor(W * 4, H, layers, 7))
  }
  await sharp(frames, { join: { animated: true } }).gif({ delay: [...MS[id], 700], loop: 0 }).toFile(`${OUT}${id}_attack_preview.gif`)
}
console.log('ok')
