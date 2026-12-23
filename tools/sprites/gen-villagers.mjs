// Generates the 4 human villagers of Adventure Mode in the game's own pixel-art style
// (16x16 idle GIFs: soft multi-tone shading, per-pixel grain, 2px blinking eyes, subtle prop animation).
//   node tools/sprites/gen-villagers.mjs     then `npm run assets`
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { isMain, ROOT, sharp } from './env.mjs'

const [W, H] = [16, 16]
const FRAMES = 8
const BLINK = 6
const DELAYS = [220, 220, 220, 220, 220, 220, 120, 900]

const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
const noise = (x, y, s = 0) => {
  const n = Math.sin((x + s * 13) * 127.1 + (y + s * 7) * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/** Shared warm human skin ramp (1 darkest edge .. 6 brightest forehead/cheek) + eyes (W white, E dark pupil). */
const SKIN = {
  1: '7b3f2b', 2: '9e5940', 3: 'bd765b', 4: 'd28f73', 5: 'dea68c', 6: 'eabba3',
  W: 'd8d4ce', E: '141214',
}

const VILLAGERS = {
  /** Weapons master: grey swept hair, cheek scar, stubble, leather & chainmail, vertical steel sword. */
  trainer: {
    seed: 11,
    colors: {
      ...SKIN,
      h: '4d4b4a', H: '747270', g: '9b9995', G: 'c2c0ba', // silver-grey hair
      t: '7a5948', T: '98735e', // grey-brown stubble
      c: '8f3b2e', // cheek scar
      m: '464b54', M: '757c88', s: 'aeb6c4', S: 'e2e8f2', // mail & steel blade
      a: '26160e', A: '422718', l: '633c24', L: '855434', // leather armor
      b: '9e7428', B: 'd8ab4a', // brass buckle / crossguard
      k: '1e1612', K: '35261e', // boots
    },
    rows: [
      '.....hHGHh......',
      '....hHGgGHh.....',
      '...hHGHgHHHh....',
      '...hH56653Hh..s.',
      '...254255242..S.',
      '...24WE44EW2..s.',
      '....4WE44EW3..s.',
      '....3c55553...s.',
      '....2tTttT2...s.',
      '....1mMMMm1..BsB',
      '..aAAlMmlAAa..b.',
      '.aALlALbALlAa44.',
      '.aAlAALBAAlAa33.',
      '.43aAAAlAAAa.aA.',
      '....aAAaAAa.....',
      '....kKk.kKk.....',
    ],
    // Subtle steel glint traveling down the sword blade on frames 1..4
    tint(x, y, f, ch) {
      if ((ch === 's' || ch === 'S') && x === 14 && y === 3 + (f % 6)) return [255, 255, 255]
      return null
    },
  },

  /** Village herbalist: soft linen headscarf over chestnut hair, emerald eyes, green dress, glowing herb phial/staff. */
  healer: {
    seed: 23,
    colors: {
      ...SKIN,
      E: '1d6b38', // emerald iris (like the priest)
      u: '6e665c', U: '9c9385', v: 'c7beae', V: 'e4dccb', // warm linen hood/scarf
      h: '4a2614', H: '784122', r: '9e5a34', // chestnut hair peeking out
      d: '162e18', D: '264d28', g: '3b7038', G: '59944d', // forest-green robe
      w: '4a301a', W: 'd8d4ce', // staff wood (W stays eye white; wood uses p/P)
      p: '4a301a', P: '78502c', // staff wood
      f: '2c8c4a', F: '6fe082', Y: 'd6ffbc', // glowing healing gem
    },
    rows: [
      '.....uVVVu......',
      '....uVVvVVu.....',
      '...uVvhHhvVu....',
      '..uVvh565hvVu...',
      '.FuV3545543Vu...',
      'FYFV4WE44EWVu...',
      '.FfV4WE44EWVu...',
      '..pV4555554Vu...',
      '..PV3343343Vu...',
      '..pVuDgGgDuVu...',
      '.4PpUDgGgDUu....',
      '.3P.uDgGgDuD....',
      '..p.dDgGgDdD3...',
      '..p.dDgggdDd4...',
      '..p.dDgGgDd.....',
      '..p.dDdgdDd.....',
    ],
    light: { x: 1, y: 5, reach: 8, color: [110, 235, 130], powers: [0.32, 0.42, 0.5, 0.42, 0.32, 0.28, 0.35, 0.38] },
    tint(x, y, f, ch) {
      if (ch === 'Y') return f % 2 === 0 ? [235, 255, 210] : [165, 245, 155]
      return null
    },
  },

  /** Village shopkeeper: brown wool cap, rosy cheeks, thick mustache, red sleeves, cream apron, gold pouch. */
  shopkeeper: {
    seed: 37,
    colors: {
      ...SKIN,
      c: '2e241b', C: '4d3c2d', q: '6e5742', Q: '8c7158', // wool cap
      m: '331b0e', M: '573019', n: '754426', // chestnut mustache
      r: '4f1414', R: '7d2220', x: 'a6342c', // crimson shirt
      a: '786d5c', A: 'a89b84', v: 'cfc2aa', V: 'e6dbc6', // linen apron
      o: '7d5616', O: 'bd8824', Y: 'f5cd56', // gold coin pouch
      k: '1e1814', K: '382e26', // shoes
    },
    rows: [
      '....cCQQQCc.....',
      '...cCQqqqQCc....',
      '..ccCCCCCCCCc...',
      '...345665432....',
      '...254255242....',
      '...24WE44EW2....',
      '....4WE44EW3....',
      '....3mMnMm3.....',
      '...2mMMnMMm2....',
      '....1343331.....',
      '..rRxvVVvxRr....',
      '.rRxxvVVvxRRo...',
      '.rRxAvVVvAxOYO..',
      '.43.AvVVvA.OYYO.',
      '....aAVVAa..oOo.',
      '....kKk.kKk.....',
    ],
    tint(x, y, f, ch) {
      if (ch === 'Y' && ((x + y + f) % 5 === 0)) return [255, 246, 175]
      return null
    },
  },

  /** Captain of the guard: open steel helmet, greying black beard, royal-blue tabard with gold crest, halberd with pennant. */
  captain: {
    seed: 53,
    colors: {
      ...SKIN,
      i: '323740', I: '58606e', s: '8b94a6', S: 'c5cedc', H: 'edf2fa', // steel helmet & mail
      b: '1a181a', B: '323034', g: '68666c', // greying black beard
      t: '16244f', T: '253d82', u: '3858b0', // royal blue tabard
      y: '96701e', Y: 'd9ab38', // gold crest & trim
      r: '6b1818', R: 'a82824', // crimson pennant
      p: '472d18', P: '6e4828', // halberd shaft
      k: '1c2028', K: '3e4552', // iron greaves
    },
    rows: [
      '.s....iSSi......',
      'sS...iSSHSi.....',
      'sS..iIsSSsIi....',
      'sS..iIIIIIIi....',
      'RRp.24255242....',
      'rRp.24WE44EW2...',
      '.rp..4WE44EW3...',
      '..p..bB44Bb3....',
      '..p..bgBBgb2....',
      '..p..iBggBi.....',
      '..P.iItTTtIi....',
      '.4PiItTYYtTIi...',
      '.3p.iItTTtIis3..',
      '..p.iItTTtIi43..',
      '..p..iTttTi.....',
      '..p..kKk.kKk....',
    ],
    // Small crimson pennant subtly shifts its tip between frames
    swap(x, y, f, ch) {
      if (y === 4 && x === 0 && f % 4 >= 2) return 'r'
      if (y === 5 && x === 0 && f % 4 >= 2) return '.'
      if (y === 6 && x === 0 && f % 4 >= 2) return 'r'
      return ch
    },
  },

  /** Village mage: pointed starry blue hat, wise grey beard, indigo robe with gold trim, arcane crystal staff. */
  mage: {
    seed: 71,
    colors: {
      ...SKIN,
      E: '1f52a8', // bright sapphire eyes
      n: '161a3c', N: '242d64', b: '384894', B: '556bc4', // midnight-indigo hat & robe
      y: '9e741e', Y: 'e0b440', // gold trim & hat band
      g: '767882', G: 'adb0ba', s: 'd4d6de', // wise grey-white beard & brows
      p: '3d2515', P: '633e22', // wooden staff
      a: '3276b8', A: '66c8ff', O: 'e6fbff', // glowing arcane orb
    },
    rows: [
      '.......bB.......',
      '......nNBn......',
      '.....nNBbn......',
      '....nNYyYNn..A..',
      '...nNBBBBBNnAOA.',
      '...24WE44EW2.a..',
      '....4WE44EW3.P..',
      '....3gGsGg3..p..',
      '....2gGGsg2..P..',
      '....nNgGgNn..p..',
      '..nNBBYBYBBnp4..',
      '.nNBbNYBYNbBp3..',
      '.nNBnNYBYNnBp...',
      '.43nNNYBYNNnp...',
      '...nNNYBYNNnp...',
      '...nNnYYYnNnp...',
    ],
    light: { x: 14, y: 4, reach: 9, color: [95, 200, 255], powers: [0.35, 0.48, 0.58, 0.48, 0.35, 0.30, 0.38, 0.42] },
    tint(x, y, f, ch) {
      if (ch === 'O') return f % 2 === 0 ? [235, 252, 255] : [140, 224, 255]
      return null
    },
  },
}

function renderFrame(v, f) {
  const out = Buffer.alloc(W * H * 4)
  const light = v.light
  const power = light ? light.powers[f % light.powers.length] : 0
  v.rows.forEach((row, y) => {
    if (row.length !== W) throw new Error(`row ${y} is ${row.length} wide: "${row}"`)
    ;[...row].forEach((rawCh, x) => {
      const ch = v.swap ? v.swap(x, y, f, rawCh) : rawCh
      if (ch === '.') return
      const isEye = ch === 'W' || ch === 'E'
      let rgb
      const override = v.tint?.(x, y, f, ch)
      if (override) {
        rgb = override
      } else {
        const key = isEye && f === BLINK ? (y === 5 ? '2' : '4') : ch
        const c = v.colors[key]
        if (!c) throw new Error(`no color for "${key}"`)
        const base = hex(c)
        const shade = isEye ? 1 : 0.94 + noise(x, y, v.seed) * 0.12
        const lit = !light || isEye ? 0 : power * Math.max(0, 1 - Math.hypot(x - light.x, y - light.y) / light.reach)
        rgb = base.map((val, i) => val * shade + (light ? light.color[i] * lit * (0.25 + val / 400) : 0))
      }
      out.set([...rgb.map((n) => Math.max(0, Math.min(255, Math.round(n)))), 255], (y * W + x) * 4)
    })
  })
  return out
}

/** Paints a 24x24 Rembrandt-lit dark-fantasy portrait bust for the Captain to match the other painted portraits. */
function captainPortrait() {
  const S = 24
  const buf = Buffer.alloc(S * S * 3)
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)))
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)))
  const BG_DARK = [22, 16, 11], BG_MID = [56, 42, 26]
  const STEEL_D = [26, 28, 34], STEEL_M = [88, 94, 106], STEEL_L = [195, 198, 206]
  const SKIN_SH = [52, 26, 18], SKIN_M = [168, 106, 72], SKIN_HI = [228, 174, 132]
  const BEARD_D = [22, 17, 15], BEARD_M = [74, 68, 64], BEARD_G = [132, 126, 118]
  const BLUE_D = [16, 22, 46], BLUE_M = [42, 62, 112], GOLD = [196, 152, 58]

  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    // Strong key light from left-front, deep chiaroscuro shadow on the right (matching trainer/merchant)
    const key = Math.max(0, Math.min(1, 1.05 - (x - 4) / 14 - Math.abs(y - 9) / 24))
    const grain = (noise(x, y, 99) - 0.5) * 14
    let c = mix(BG_DARK, BG_MID, Math.max(0, 0.85 - Math.hypot((x - 8) / 16, (y - 10) / 16)))

    // Broad armored shoulders + blue tabard (y >= 18)
    const shD = Math.hypot((x - 11.5) / 12.5, (y - 26.5) / 10)
    if (shD < 1) {
      const pauldron = Math.abs(x - 11.5) > 5.2
      if (pauldron) {
        c = mix(STEEL_D, STEEL_M, key * 0.95)
        if (x < 7 && y === 20) c = mix(c, STEEL_L, 0.5)
      } else {
        const trim = Math.abs(x - 11.5) < 1.6 && y >= 21
        c = trim ? mix(BLUE_D, GOLD, 0.4 + key * 0.55) : mix(BLUE_D, BLUE_M, key * 0.95)
      }
    }

    // Large head bust filling the frame (like trainer.png & merchant.png)
    const headD = Math.hypot((x - 11.5) / 7.2, (y - 10.5) / 8.8)
    if (headD < 1) {
      const round = Math.sqrt(Math.max(0, 1 - headD * headD))
      const lit = Math.max(0, Math.min(1, key * 0.9 + round * 0.35 - 0.15))
      const isHelmet = y < 7.2 || (y < 13 && (x < 6 || x > 17))
      if (isHelmet) {
        const brow = y >= 6 && y <= 7.2
        const spec = Math.max(0, 1 - Math.hypot(x - 8.2, y - 4.2) / 3.8)
        c = mix(STEEL_D, STEEL_M, lit)
        if (spec > 0.2) c = mix(c, STEEL_L, spec * 0.85)
        if (brow) c = mix(STEEL_D, STEEL_L, lit * 0.7)
      } else {
        c = mix(SKIN_SH, SKIN_M, Math.min(1, lit * 1.15))
        if (lit > 0.58) c = mix(c, SKIN_HI, (lit - 0.58) * 1.8)
        // Recessed shadowed eye sockets (rows 8-10, painterly like merchant/trainer)
        const leftEye = Math.hypot((x - 9) / 2.2, (y - 9.4) / 1.4)
        const rightEye = Math.hypot((x - 14.5) / 2.2, (y - 9.4) / 1.4)
        if (leftEye < 1) c = mix(c, [30, 16, 12], (1 - leftEye) * 0.88)
        if (rightEye < 1) c = mix(c, [24, 13, 10], (1 - rightEye) * 0.94)
        // Nose bridge & tip catch light
        if (x === 11 && y >= 9 && y <= 12) c = mix(c, SKIN_HI, 0.55)
        if (x === 12 && y >= 10 && y <= 12) c = mix(c, SKIN_SH, 0.45)
        // Cheekbone catchlight
        if (x >= 7 && x <= 9 && y >= 11 && y <= 12) c = mix(c, SKIN_HI, 0.38)
        // Full greying beard & mustache (y >= 13)
        if (y >= 13) {
          const mouth = y === 14 && x >= 10 && x <= 13
          const streak = noise(x, y, 7) > 0.55
          const beardBase = mix(BEARD_D, streak ? BEARD_G : BEARD_M, lit * 0.95)
          c = mouth ? mix(SKIN_SH, [102, 52, 40], lit) : beardBase
        }
      }
    }

    const i = (y * S + x) * 3
    buf[i] = clamp(c[0] + grain)
    buf[i + 1] = clamp(c[1] + grain)
    buf[i + 2] = clamp(c[2] + grain)
  }
  return sharp(buf, { raw: { width: S, height: S, channels: 3 } }).png()
}

/** Paints a 24x24 Rembrandt-lit dark-fantasy portrait bust for the Mage (pointed hat, white beard, arcane glow). */
function magePortrait() {
  const S = 24
  const buf = Buffer.alloc(S * S * 3)
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)))
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)))
  const BG_DARK = [14, 13, 22], BG_MID = [36, 34, 58]
  const HAT_D = [20, 24, 52], HAT_M = [48, 60, 118], HAT_L = [86, 108, 178]
  const GOLD = [212, 168, 64]
  const SKIN_SH = [56, 30, 22], SKIN_M = [174, 118, 86], SKIN_HI = [228, 178, 140]
  const BEARD_D = [64, 66, 74], BEARD_M = [148, 152, 162], BEARD_L = [216, 220, 228]

  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const key = Math.max(0, Math.min(1, 1.05 - (x - 4) / 14 - Math.abs(y - 10) / 24))
    const arcane = Math.max(0, 1 - Math.hypot((x - 20) / 11, (y - 12) / 12)) * 0.35
    const grain = (noise(x, y, 131) - 0.5) * 14
    let c = mix(BG_DARK, BG_MID, Math.max(0, 0.85 - Math.hypot((x - 10) / 16, (y - 10) / 16)))

    // Robed shoulders
    if (Math.hypot((x - 11.5) / 12, (y - 26) / 9.5) < 1) {
      const trim = Math.abs(x - 11.5) < 1.7
      c = trim ? mix(HAT_D, GOLD, 0.45 + key * 0.5) : mix(HAT_D, HAT_M, key * 0.9)
    }

    // Face & beard
    const headD = Math.hypot((x - 11.5) / 6.4, (y - 12.2) / 7.8)
    if (headD < 1) {
      const round = Math.sqrt(Math.max(0, 1 - headD * headD))
      const lit = Math.max(0, Math.min(1, key * 0.9 + round * 0.35 - 0.15))
      c = mix(SKIN_SH, SKIN_M, Math.min(1, lit * 1.15))
      if (lit > 0.58) c = mix(c, SKIN_HI, (lit - 0.58) * 1.6)
      // Bushy grey eyebrows & recessed eyes
      if (y === 9 && x >= 7 && x <= 16) c = mix(BEARD_D, BEARD_L, lit * 0.85)
      const le = Math.hypot((x - 9) / 1.9, (y - 10.6) / 1.2)
      const re = Math.hypot((x - 14.3) / 1.9, (y - 10.6) / 1.2)
      if (le < 1) c = mix(c, [24, 28, 52], (1 - le) * 0.85)
      if (re < 1) c = mix(c, [20, 24, 44], (1 - re) * 0.92)
      if (x === 11 && y >= 10 && y <= 13) c = mix(c, SKIN_HI, 0.5)
      // Long flowing grey-white beard (y >= 14)
      if (y >= 14) {
        const mouth = y === 15 && x >= 10 && x <= 13
        const strand = noise(x, Math.floor(y / 2), 19) > 0.55 ? 1 : 0.6
        c = mouth ? SKIN_SH : mix(BEARD_D, strand > 0.8 ? BEARD_L : BEARD_M, lit * 0.95)
      }
    }

    // Pointed wizard hat cone + wide brim (y <= 8)
    const coneW = Math.max(0, (y - 0.5) * 0.95)
    const inCone = y <= 7 && Math.abs(x - 11.5) <= coneW
    const inBrim = y >= 6 && y <= 8 && Math.abs(x - 11.5) <= 9.2 - Math.abs(y - 7.2) * 1.6
    if (inCone || inBrim) {
      const band = y === 6 && Math.abs(x - 11.5) <= coneW
      c = band ? mix(HAT_D, GOLD, 0.45 + key * 0.55) : mix(HAT_D, key > 0.6 ? HAT_L : HAT_M, key * 0.95)
    }

    // Cool arcane rim light from the right (staff orb)
    c = mix(c, [110, 215, 255], arcane)
    const i = (y * S + x) * 3
    buf[i] = clamp(c[0] + grain)
    buf[i + 1] = clamp(c[1] + grain)
    buf[i + 2] = clamp(c[2] + grain)
  }
  return sharp(buf, { raw: { width: S, height: S, channels: 3 } }).png()
}

if (isMain(import.meta.url)) {
  const dir = join(ROOT, 'public/assets/npcs')
  mkdirSync(join(dir, 'portraits'), { recursive: true })
  for (const [id, v] of Object.entries(VILLAGERS)) {
    if (v.rows.length !== H) throw new Error(`${id}: ${v.rows.length} rows`)
    const raw = Buffer.concat(Array.from({ length: FRAMES }, (_, f) => renderFrame(v, f)))
    const file = join(dir, `${id}.gif`)
    await sharp(raw, { raw: { width: W, height: H * FRAMES, channels: 4, pageHeight: H } })
      .gif({ delay: DELAYS, loop: 0, dither: 0, keepDuplicateFrames: true })
      .toFile(file)
    console.log(`${id} -> ${file}`)
  }
  const capPortrait = join(dir, 'portraits/captain.png')
  await captainPortrait().toFile(capPortrait)
  console.log(`captain portrait -> ${capPortrait}`)
  const mPortrait = join(dir, 'portraits/mage.png')
  await magePortrait().toFile(mPortrait)
  console.log(`mage portrait -> ${mPortrait}`)
}
