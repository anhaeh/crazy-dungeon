// Generates Adventure Mode's special village & cave visual assets:
//   public/assets/terrains/cave_voxel.png           3D voxel cave entrance (slices, like chest.png)
//   public/assets/terrains/village/fountain_fx.png  10-frame 40x40 animated water jets & ripples for the 2x2 fountain
//   public/assets/items/wild_berry.png              16x16 wild forest berries icon
//   public/assets/items/forest_apple.png            16x16 crisp forest apple icon
//   node tools/gen-village-fx.mjs
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { glow, grain, MID, model, mottle, slices } from './props/voxel.mjs'
import { pal } from './terrains/lib.mjs'

const save = (file, w, h, d) => sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toFile(file)

/** 3D voxel cave entrance: mossy stone cavern arch with deep dark interior, open front and twin glowing torches. */
function caveEntrance() {
  const ROCK = pal('#282522', '#3d3935', '#55504a', '#706a62', '#8c857a')
  const LEAF = pal('#162e10', '#244a18', '#386b24', '#508c32')
  const VOID = pal('#050407', '#0c0910')
  const WOOD = pal('#2e1d14', '#543822')
  const FIRE = pal('#c85a14', '#ffa830', '#fff0a8')
  const m = model()

  // Rugged rocky hillside mass with a hollowed cavern arch opening toward +z (front)
  m.fill((x, y, z) => {
    const dx = Math.abs(x - MID)
    // Taper gently at the top & front edges so it reads as an organic rocky mound/arch
    const maxY = 15 - Math.floor(dx * 0.38) - (z > 15 ? 2 : z < 2 ? 1 : 0)
    if (y > maxY || z > 18) return false
    // Front walk-in tunnel cutout (open arch facing the camera, deep pitch-black cavity inside)
    const inArch = y <= 10 && ((x - MID) / 5.8) ** 2 + ((y - 1.5) / 8.8) ** 2 < 1
    if (inArch && z >= 6) return false // open hollow mouth you can walk right into!
    return true
  }, (x, y, z) => {
    const inTunnelBack = z < 6 && y <= 10 && ((x - MID) / 6.1) ** 2 + ((y - 1.5) / 9.1) ** 2 < 1
    if (inTunnelBack) return VOID[grain(x, y, z, 1) > 0.7 ? 1 : 0]
    const dx = Math.abs(x - MID)
    const roofY = 15 - Math.floor(dx * 0.38) - (z > 15 ? 2 : 0)
    // Mossy woodland turf draping over the top of the stone arch
    if (y >= roofY - 2 && z >= 2 && grain(x, y, z, 2) < 0.72) {
      return LEAF[y === roofY ? (grain(x, y, z, 3) > 0.5 ? 3 : 2) : grain(x, y, z, 4) > 0.5 ? 2 : 1]
    }
    // Darker recessed inner arch stones vs sunlit outer boulders
    const archRim = Math.abs(((x - MID) / 6.3) ** 2 + ((y - 1.5) / 9.3) ** 2 - 1) < 0.25 && z >= 12
    if (archRim) return mottle(ROCK, 3, 5)(x, y, z)
    return mottle(ROCK, y > 9 ? 3 : y < 2 ? 1 : 2, 6)(x, y, z)
  })

  // Stepped dark threshold right inside the open mouth (y = 0) so the cavity reads as a deep shadowed tunnel
  m.box(5, 0, 6, 14, 0, 17, (x, y, z) => (z < 12 ? VOID[0] : z < 15 ? VOID[1] : ROCK[0]))

  // Twin wall torches mounted on the front rock pillars
  for (const tx of [2, 17]) {
    m.box(tx, 3, 18, tx, 5, 18, WOOD[1])
    m.set(tx, 6, 18, glow(FIRE[1])).set(tx, 7, 18, glow(FIRE[2]))
    m.set(tx, 5, 19, WOOD[0]).set(tx, 6, 19, glow(FIRE[0]))
  }
  return m
}

/** 10-frame 40x40 animated water plume, arcing cascades, sparkles and basin ripples for the 2x2 village fountain. */
function fountainFx() {
  const FRAMES = 10
  const S = 40
  const d = new Uint8Array(S * FRAMES * S * 4)
  const plot = (frame, x, y, c, a = 255) => {
    const px = Math.round(x), py = Math.round(y)
    if (px < 0 || py < 0 || px >= S || py >= S) return
    const i = (py * (S * FRAMES) + frame * S + px) * 4
    if (a >= d[i + 3]) d.set([c[0], c[1], c[2], a], i)
  }
  const FOAM = [232, 252, 255]
  const SPRAY = [148, 232, 248]
  const RIPPLE = [104, 214, 236]
  const cx = 19.5, cy = 19.5

  for (let f = 0; f < FRAMES; f++) {
    const phase = f / FRAMES // 0..1

    // 1. Expanding concentric water ripples in the lower basin (2 staggered rings)
    for (const offset of [0, 0.5]) {
      const p = (phase + offset) % 1
      const r = 6.5 + p * 6.5
      const alpha = Math.round(Math.sin(p * Math.PI) * 195)
      for (let a = 0; a < 36; a++) {
        const ang = (a / 36) * Math.PI * 2
        if ((a + f) % 3 === 0) continue
        plot(f, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.92, p < 0.4 ? FOAM : RIPPLE, alpha)
      }
    }

    // 2. Four arcing water cascades pouring N/S/E/W from the upper bowl into the lower pool
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let step = 0; step < 5; step++) {
        const t = ((step / 5) + phase) % 1
        const dist = 2.5 + t * 6.2
        const arcLift = Math.sin(t * Math.PI) * 3.5 - t * 2.5
        const wx = cx + dx * dist
        const wy = cy + dz * dist * 0.85 - arcLift - 4
        plot(f, wx, wy, t < 0.35 || t > 0.8 ? FOAM : SPRAY, 240)
        // Splash droplet where the jet hits the pool
        if (t > 0.82) {
          plot(f, wx + dz * 1.4, wy - 1.2, FOAM, 220)
          plot(f, wx - dz * 1.4, wy - 0.8, SPRAY, 180)
        }
      }
    }

    // 3. Bubbling central plume rising and falling at the crown of the fountain
    const bob = Math.sin(phase * Math.PI * 2) * 1.4
    const topY = cy - 9.5 - bob
    plot(f, cx, topY, FOAM, 255)
    plot(f, cx - 1, topY + 1, FOAM, 240)
    plot(f, cx + 1, topY + 1, FOAM, 240)
    plot(f, cx, topY + 2, SPRAY, 230)
    // Tiny dancing water droplets spraying off the crown
    const spr = (phase * 4) % 1
    plot(f, cx - 2.2 - spr * 1.5, topY + spr * 3, FOAM, Math.round((1 - spr) * 230))
    plot(f, cx + 2.2 + spr * 1.5, topY + spr * 3, FOAM, Math.round((1 - spr) * 230))
  }
  return { w: S * FRAMES, h: S, d }
}

/** 16x16 pixel-art item icon from ASCII art. */
function icon(rows, palette) {
  const S = 16
  const d = new Uint8Array(S * S * 4)
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const hex = palette[ch]
    if (!hex) return
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    d.set([...rgb, 255], (y * S + x) * 4)
  }))
  return { w: S, h: S, d }
}

const wildBerry = icon([
  '................',
  '.......ggG......',
  '.....ggGGGg.....',
  '....gGGg.sg.....',
  '.....gg.ss.gg...',
  '......rrsrrgGg..',
  '.....rHRrRRrg...',
  '....rRRRrrRRr...',
  '...rrRrRrrHRr...',
  '..rHRrRRrrRRr...',
  '..rRRRrrHRrr....',
  '...rrr.rRRr.....',
  '....rr.rRRr.....',
  '.....r..rr......',
  '................',
  '................',
], {
  g: '#1c4218', G: '#4a8c32', s: '#5c3c22',
  r: '#5e1018', R: '#b82230', H: '#ff707c',
})

const forestApple = icon([
  '................',
  '........ss......',
  '.......s.ggG....',
  '........gGGGg...',
  '....rrrrsrrrr...',
  '...rRRRrrRRRRr..',
  '..rRHHrRRRRRRr..',
  '..rRHRRRRRRRRr..',
  '..rRRRRRRRRRRr..',
  '..rRRRRRRRRRrr..',
  '...rRRRRRRRRr...',
  '...rRRRRRRRrr...',
  '....rRRRRRrr....',
  '.....rr.rrr.....',
  '................',
  '................',
], {
  s: '#5c381e', g: '#204a18', G: '#529c38',
  r: '#6e1612', R: '#cc2e24', H: '#ff9670',
})

mkdirSync('public/assets/terrains/village', { recursive: true })
mkdirSync('public/assets/items', { recursive: true })

const caveSheet = slices([caveEntrance()])
await save('public/assets/terrains/cave_voxel.png', caveSheet.w, caveSheet.h, caveSheet.d)
const fx = fountainFx()
await save('public/assets/terrains/village/fountain_fx.png', fx.w, fx.h, fx.d)
await save('public/assets/items/wild_berry.png', wildBerry.w, wildBerry.h, wildBerry.d)
await save('public/assets/items/forest_apple.png', forestApple.w, forestApple.h, forestApple.d)
console.log('Generated cave_voxel.png, fountain_fx.png, wild_berry.png, forest_apple.png')
