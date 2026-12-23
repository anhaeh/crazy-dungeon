// The treasure chest: a prop's body with the signs of something to interact with (light, halo and sparkles).
import { image, mix, pal, rand, set } from '../terrains/lib.mjs'
import { glow, MID, model, mottle } from './voxel.mjs'

const LACQUER = pal('#2a1238', '#43205a', '#5f3080', '#7d48a4', '#9c68c4')
const GOLD = pal('#7a4c14', '#b87a20', '#e6ac3a', '#ffd86e', '#fff2ba')
const LIGHT = pal('#ffb43c', '#ffe28a', '#fff8d8')
const GEM = pal('#1f9aa8', '#6ff0f0')

export function chest() {
  const m = model()
  // The lid is a barrel, a little narrower at the top.
  const lid = (x, y, z) => ((z - 10.5) / 5.2) ** 2 + ((y - 5) / 4.4) ** 2 <= 1 && Math.abs(x - MID) <= (y > 8 ? 7.5 : 8.5)
  const planks = (shade) => (x, y, z) => mottle(LACQUER, shade, 1, 0.15)(x, y, z)
  m.box(1, 0, 6, 18, 4, 15, (x, y, z) => planks(y === 2 ? 0 : 2)(x, y, z))
  m.fill((x, y, z) => y >= 6 && lid(x, y, z), (x, y, z) => planks(z === 8 || z === 12 ? 1 : 3)(x, y, z))
  m.box(1, 5, 6, 18, 5, 14, LACQUER[0])
  m.box(2, 5, 15, 17, 5, 15, (x) => glow(LIGHT[x > 5 && x < 14 ? 2 : 1])) // it leaks light: the lid doesn't close
  // Gold: corners, two straps and the edges of both halves.
  m.tint((x, y) => y !== 5 && (x === 1 || x === 18 || (y > 8 && (x === 2 || x === 17))), (x, y) => GOLD[y > 7 ? 3 : 2])
  m.tint((x, y) => y !== 5 && (x === 5 || x === 14), (x, y, z) => GOLD[z === 10 ? 4 : y > 5 ? 3 : 2])
  m.tint((x, y, z) => y === 6 && z >= 14, GOLD[3]).tint((x, y, z) => z === 15 && y === 4, GOLD[2]).tint((x, y, z) => z === 15 && y === 0, GOLD[1])
  for (const x of [1, 17]) m.box(x, 0, 15, x + 1, 1, 16, GOLD[2]) // feet
  // Lock: a gold plate with a dark keyhole, and a jewel over it.
  m.box(8, 1, 16, 11, 6, 16, (x, y) => GOLD[y === 6 ? 4 : y === 1 || x === 11 ? 1 : 3])
  m.box(9, 2, 16, 10, 4, 16, (x, y) => (y === 2 && x === 10 ? GOLD[1] : LACQUER[0]))
  return m.box(9, 9, 11, 10, 9, 12, (x, y, z) => glow(GEM[z === 11 && x === 9 ? 1 : 0]))
}

export const HALO = 36
/** Pool of golden light around the chest, brightest next to it. */
export function halo() {
  const img = image(HALO, HALO), c = (HALO - 1) / 2, r = rand(5)
  for (let y = 0; y < HALO; y++) for (let x = 0; x < HALO; x++) {
    const d = Math.hypot(x - c, y - c) / c + (r() - 0.5) * 0.08
    if (d >= 1) continue
    set(img, x, y, mix(LIGHT[0], LIGHT[1], Math.max(0, 0.6 - d)))
    img.d[(y * HALO + x) * 4 + 3] = [110, 78, 48, 24][Math.max(0, Math.min(3, Math.floor(d * 4 + (r() - 0.5) * 0.9)))]
  }
  return img
}

export const SPARKLE = { w: 24, h: 30, frames: 12 }
/** Twinkles born here and there over the chest; the sheet is a single row. */
export function sparkles() {
  const { w, h, frames } = SPARKLE, img = image(w * frames, h)
  const star = (f, x, y, size) => {
    const px = (dx, dy, c) => set(img, f * w + x + dx, y + dy, c)
    for (let i = size; i > 0; i--) for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]]) px(dx, dy, i === size && size > 1 ? LIGHT[0] : LIGHT[1])
    px(0, 0, LIGHT[2])
  }
  for (const [start, x, y] of [[0, 5, 12], [3, 18, 8], [6, 11, 4], [9, 20, 17]])
    [0, 1, 2, 1, 0].forEach((size, i) => star((start + i) % frames, x, y - (i >> 1), size))
  return img
}

/** Behind the chest in its dialog portrait. */
export const portraitBack = (x, y) => mix(pal('#3a2450')[0], pal('#120a1c')[0], Math.min(1, Math.hypot(x - MID, y - 9) / 13))
