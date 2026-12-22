// Drawing helpers shared by the terrain themes. Everything is deterministic: same code, same pixels.

export const N = 20 // tile size

export const pal = (...hexes) => hexes.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))
export const digits = (s) => [...s].map(Number)
export const clamp = (v, max) => Math.max(0, Math.min(max, v))
export const mod = (v, m) => ((v % m) + m) % m

export function rand(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One random value per pixel of a tile. */
export function noise(seed) {
  const r = rand(seed)
  return Array.from({ length: N * N }, () => r())
}

/**
 * Tileable cells, one entry per pixel: [distance to its centre, gap to the next cell, cell id]. `sy` > 1 flattens them.
 * Variants (`v` > 0) only move the centres away from the border, so every variant joins with the others.
 */
export function cells(seed, count, sy = 1, v = 0) {
  const r = rand(seed), rv = rand(seed + v * 977)
  const pts = Array.from({ length: count }, () => {
    const p = [r() * N, r() * N]
    const inner = p.every((q) => q > 5 && q < N - 5)
    return v && inner ? [5 + rv() * (N - 10), 5 + rv() * (N - 10)] : p
  })
  const wrap = (d) => Math.min(Math.abs(d), N - Math.abs(d))
  return Array.from({ length: N * N }, (_, k) => {
    const d = pts
      .map(([px, py], id) => [Math.hypot(wrap((k % N) - px), wrap(Math.floor(k / N) - py) * sy), id])
      .sort((p, q) => p[0] - q[0])
    return [d[0][0], d[1][0] - d[0][0], d[0][1]]
  })
}

export const image = (w, h) => ({ w, h, d: new Uint8Array(w * h * 4) })
export function set(img, x, y, c) {
  if (c && x >= 0 && y >= 0 && x < img.w && y < img.h) img.d.set([...c, 255], (y * img.w + x) * 4)
}
export function get(img, x, y) {
  return [...img.d.subarray((y * img.w + x) * 4, (y * img.w + x) * 4 + 3)]
}
export const filled = (img, x, y) => img.d[(y * img.w + x) * 4 + 3] > 0
export function paste(img, src, x0, y0) {
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (filled(src, x, y)) set(img, x0 + x, y0 + y, get(src, x, y))
}

/** Stamps ASCII art; characters missing from `key` are transparent. */
export function stamp(img, x0, y0, rows, key) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => set(img, x0 + x, y0 + y, key[ch])))
}
export const flip = (rows) => rows.map((row) => [...row].reverse().join(''))

export function line(img, x0, y0, x1, y1, c) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
  for (let i = 0; i <= n; i++) set(img, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c)
}

/** A wandering crack: dark line with a lit lower lip. `angle` in turns (0 = right, 0.25 = down). */
export function crack(img, r, x, y, angle, len, dark, light) {
  const path = []
  let a = angle * Math.PI * 2
  for (let i = 0; i < len; i++) {
    path.push([Math.round(x), Math.round(y)])
    a += (r() - 0.5) * 1.1
    a += (angle * Math.PI * 2 - a) * 0.25
    x += Math.cos(a)
    y += Math.sin(a)
  }
  if (light) for (const [px, py] of path) set(img, px, py + 1, light)
  for (const [px, py] of path) set(img, px, py, dark)
  return path
}

/** Irregular round shape as a test function; `rough` is how far its outline strays. */
export function shape(cx, cy, rx, ry, r, rough = 0.12) {
  const [p, q, s] = [r() * 7, r() * 7, r() * 7]
  return (x, y) => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry
    const t = Math.atan2(dy, dx)
    return Math.hypot(dx, dy) / (1 + rough * (Math.sin(3 * t + p) + 0.7 * Math.sin(5 * t + q) + 0.4 * Math.sin(8 * t + s)))
  }
}

/** Paints the pixels where `dist` < 1; `paint(d, x, y)` returns a colour or nothing. */
export function blob(img, dist, paint) {
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const d = dist(x, y)
    if (d < 1) set(img, x, y, paint(d, x, y))
  }
}

export const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))

/** Ground tinted by something that shines, fading with the distance. */
export function light(img, cx, cy, radius, colour, strength, seed) {
  const r = rand(seed)
  blob(img, (x, y) => Math.hypot(x - cx, y - cy) / radius + r() * 0.2, (d, x, y) => mix(get(img, x, y), colour, strength * (1 - d)))
}

/** Ankle-deep water: the ground shows through, so it reads as something to walk on. */
export function shallows(img, dist, r, [bank, water, ripple, glint], ripples = 5) {
  blob(img, dist, (d, x, y) => {
    if (dist(x, y - 1) >= 1) return bank
    const under = get(img, x, y)
    if (dist(x, y + 1) >= 1) return mix(under, ripple, 0.45)
    return mix(under, water, d > 0.85 ? 0.45 : d > 0.6 ? 0.6 : 0.72)
  })
  for (let i = 0, tries = 0; i < ripples && tries < 300; tries++) {
    const x = Math.floor(r() * img.w), y = Math.floor(r() * img.h), n = 2 + Math.floor(r() * 3)
    if ([0, n].some((o) => dist(x + o, y) > 0.85 || dist(x + o, y - 2) > 1)) continue
    for (let j = 0; j < n; j++) set(img, x + j, y, j === 1 && i % 3 === 0 ? glint : ripple)
    i++
  }
}

/** Scatters small stamps inside a box. */
export function scatter(img, r, count, [x0, y0, x1, y1], arts, key) {
  for (let i = 0; i < count; i++) {
    const art = arts[Math.floor(r() * arts.length)]
    stamp(img, Math.floor(x0 + r() * (x1 - x0 - art[0].length + 1)), Math.floor(y0 + r() * (y1 - y0 - art.length + 1)), art, key)
  }
}

/** Thin ring (or arc) of radius `rad`, squashed by nothing: floors are seen from above. */
export function ring(img, cx, cy, rad, paint, width = 1) {
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const d = Math.hypot(x - cx, y - cy)
    if (Math.abs(d - rad) < width / 2) set(img, x, y, paint(Math.atan2(y - cy, x - cx), x, y))
  }
}
