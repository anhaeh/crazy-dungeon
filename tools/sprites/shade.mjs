// A light pass over a finished 16x16 frame: light from the top left. Pixels just inside the outline on the top/left take a highlight,
// those on the bottom/right a shadow, and the whole figure darkens a little towards the feet, so each flat colour gets 3-4 tones.
// The outline itself (the darkest pixels) is left alone. Run it on each final frame, after mirroring, so the light never flips.
import { lum } from './gen-goblin-clan.mjs'

const OUTLINE = 42
const mix = (p, to, k) => [...p.slice(0, 3).map((v, c) => Math.max(0, Math.min(255, Math.round(v + (to[c] - v) * k)))), p[3]]

/** `light`: highlight tint, `dark`: shadow tint (a cool, dark colour reads better than black). */
export function shade(img, { light = [255, 244, 214], dark = [18, 14, 30], hi = 0.26, lo = 0.34, fall = 0.16 } = {}) {
  const H = img.length, W = img[0].length
  const solid = (x, y) => { const p = img[y]?.[x]; return !!p && lum(p) >= OUTLINE }
  const rows = img.flatMap((r, y) => (r.some(Boolean) ? [y] : [])), top = rows[0] ?? 0, bot = rows.at(-1) ?? H - 1
  return img.map((r, y) => r.map((p, x) => {
    if (!p || lum(p) < OUTLINE) return p
    const lit = !solid(x - 1, y) || !solid(x, y - 1) || !solid(x - 1, y - 1)
    const shadow = !solid(x + 1, y) || !solid(x, y + 1) || !solid(x + 1, y + 1)
    let q = mix(p, dark, fall * ((y - top) / Math.max(1, bot - top)))
    if (lit && !shadow) q = mix(q, light, hi)
    else if (shadow && !lit) q = mix(q, dark, lo)
    return q
  }))
}
