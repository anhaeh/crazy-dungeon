// Generates Cave.png (cave entrance/exit between the village and floor 1) and PortalUp.png (stairs going up),
// both 24x24 to match Portal.png.
//   node tools/gen-portals.mjs
import { join } from 'node:path'
import sharp from 'sharp'
import { pal, rand } from './terrains/lib.mjs'

const S = 24
const OUT = 'public/assets/terrains'

function make(paint) {
  const d = Buffer.alloc(S * S * 4)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const c = paint(x, y)
    d.set([c[0], c[1], c[2], 255], (y * S + x) * 4)
  }
  return sharp(d, { raw: { width: S, height: S, channels: 4 } }).png()
}

/** Rugged mossy stone cavern mouth with a dark arch and stepped dirt/stone threshold. */
function cave() {
  const ROCK = pal('#1e1c1a', '#322f2c', '#4b4642', '#68625c', '#867f76')
  const VOID = pal('#060507', '#0f0c10', '#1a151b')
  const MOSS = pal('#1a3814', '#2e5c20', '#48822e')
  const STEP = pal('#28221c', '#3d342b', '#56493c')
  const TORCH = pal('#c85a14', '#ffa830', '#fff0a8')
  const r = rand(101)
  const n = Array.from({ length: S * S }, () => r())
  return make((x, y) => {
    const k = y * S + x
    // Dark arched opening in the middle-upper part
    const archX = (x - 11.5) / 7.5
    const archY = (y - 13) / 9.5
    const inside = y >= 4 && (y >= 13 ? Math.abs(x - 11.5) < 7.2 : archX * archX + archY * archY < 1)
    if (inside) {
      if (y >= 18) { // stone steps at the mouth of the cave
        const step = y % 2 === 0 ? 2 : 1
        return STEP[n[k] > 0.7 ? Math.min(2, step) : step - 1]
      }
      if (y >= 15) return VOID[2]
      return VOID[n[k] > 0.75 ? 1 : 0]
    }
    // Warm torch sconces flanking the cave mouth
    if ((x === 3 || x === 20) && (y === 12 || y === 13)) return TORCH[y === 12 ? 2 : 1]
    if ((x === 2 || x === 4 || x === 19 || x === 21) && y === 13) return TORCH[0]
    // Stone arch ring around the opening
    const ring = Math.hypot((x - 11.5) / 9.5, (y - 13) / 11.5)
    if (y < 7 && n[k] < 0.35) return MOSS[n[k] < 0.14 ? 2 : 1]
    if (ring < 1.08 && y < 18) return ROCK[n[k] > 0.6 ? 4 : 3]
    if (y >= 21) return STEP[n[k] > 0.5 ? 2 : 1]
    return ROCK[n[k] > 0.75 ? 3 : n[k] > 0.3 ? 2 : 1]
  })
}

/** Bright stone stairs climbing UP to the previous floor (warm sunlit top, matching Portal.png's style). */
function portalUp() {
  const STONE = pal('#2a2826', '#46433e', '#66625a', '#8a8478', '#b0a998', '#d8cfa8', '#f2e8c0')
  const r = rand(202)
  const n = Array.from({ length: S * S }, () => r())
  return make((x, y) => {
    const k = y * S + x
    // Dark stone border frame at top & bottom
    if (y === 0 || y === S - 1 || x === 0 || x === S - 1) return STONE[0]
    // 4 ascending stone steps climbing from bottom-left up toward top-right warm light
    const step = Math.floor((x - 1) / 5.5) // 0..3 from left to right
    const riserY = 21 - step * 4 // higher step rises further up
    if (y < riserY - 12) return STONE[n[k] > 0.5 ? 6 : 5] // warm light pouring from above
    if (y === riserY - 12) return STONE[4]
    if (x === Math.round(1 + step * 5.5)) return STONE[1] // crisp vertical riser shadow
    const base = Math.min(5, 2 + step)
    if (y === riserY) return STONE[Math.min(6, base + 1)]
    return STONE[Math.max(1, Math.min(5, base + (n[k] > 0.7 ? 1 : n[k] < 0.25 ? -1 : 0)))]
  })
}

await cave().toFile(join(OUT, 'Cave.png'))
await portalUp().toFile(join(OUT, 'PortalUp.png'))
console.log(`Generated ${OUT}/Cave.png and ${OUT}/PortalUp.png`)
