// Generates 5 new goblin monster variants (making 7 goblin types total alongside Goblin and GoblinMarauder):
//   GoblinMage, GoblinRogue, GoblinArcher, GoblinShaman, GoblinBrute
// For each: <Image>.gif (5-frame idle), <Image>_turn.png (left/right/up), <Image>_attack.png (4 dirs x 3 frames),
// <Image>_death.gif (8-frame death), and portraits/<Image>.png (24x24).
//   node tools/sprites/gen-goblins.mjs     then `npm run assets`
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { isMain, ROOT, sharp } from './env.mjs'

const N = 16
const IDLE_DELAYS = [1000, 500, 200, 200, 500]
const DEATH_DELAYS = [90, 90, 90, 90, 100, 110, 120, 140]
const [AW, AH, OX, OY] = [32, 24, 8, 8]

const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
const noise = (x, y, s = 0) => {
  const n = Math.sin((x + s * 17) * 127.1 + (y + s * 11) * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/** Shared Crazy Dungeons goblin skin ramp (matching Goblin.gif & GoblinMarauder.gif) + fierce red eyes. */
const GOBLIN_SKIN = {
  a: '161704', // darkest outline/boot shadow
  b: '17380c', // deep green shadow
  f: '264c19', // dark olive skin
  g: '2a5c18', // mid-dark goblin green
  h: '3b6024', // mid goblin green
  i: '487627', // lit goblin green
  j: '69a24a', // bright goblin green
  l: '81b06f', // forehead highlight
  m: '98c788', // peak green highlight
  R: 'b82810', // fierce red eye
  Y: 'f25618', // bright eye glint
  c: '322708', // leather dark
  e: '4e2e0e', // leather mid
  w: '6e4622', // wood/leather light
}

const GOBLINS = {
  /** Goblin Mage: tattered pointed purple wizard hat, arcane robe, glowing violet-magenta staff. */
  GoblinMage: {
    seed: 101,
    accent: 'arcane',
    colors: {
      ...GOBLIN_SKIN,
      p: '211238', P: '3c1f66', v: '6234a3', V: '8a52d4', // purple hat & robe
      o: 'c882ff', O: 'f5dcff', // glowing arcane orb
      y: 'a87d24', K: 'e3b644', // gold trim
    },
    front: [
      '.......vP.......',
      '......pPvp......',
      '.....pPVvPp.....',
      '....pPKyKPp..o..',
      'gg.pPVVVVVp.oOo.',
      '.jgbRfgfRgbp.o..',
      '.bgffhihffgb.w..',
      '...bghihgb...e..',
      '....bgggb....w..',
      '...pPPKPPp...e..',
      '..pPvPKPvPp.gw..',
      '.pPVvPKPvVPpj...',
      '.pPvpPKPpVPp....',
      '..ppPPKPPpp..e..',
      '...pPPKPPp...e..',
      '...pPpKpPp...e..',
    ],
    side: [
      '......vP........',
      '.....pPvp.......',
      '....pPVvPp......',
      '...pPKyKPpp..o..',
      '..pPVVVVVVppOo..',
      'gg.bghjfgRbp.o..',
      '.jgbghihgfb..w..',
      '..bgbghihgb..e..',
      '...b.bgggb...w..',
      '....pPPKPPp..e..',
      '....pPvPKPp.gw..',
      '....pPVvPKPpj...',
      '....pPvPKPp..e..',
      '....pPPKPPp..e..',
      '....pPPKPPp..e..',
      '....pPpKpPp..e..',
    ],
    back: [
      '.......vP.......',
      '......pPvp......',
      '.....pPVvPp.....',
      '....pPKyKPp.....',
      'gg.pPVVVVVp.....',
      '.jgpPvvvvPpjg...',
      '.bg.pPPPPPp.gb..',
      '....bgggggb.....',
      '....pPPPPPp.....',
      '...pPvvvvPp.....',
      '..pPVvvvVPp.....',
      '.pPVvvvvVPp.....',
      '.pPvvvvvvPp.....',
      '..pPPvvvPPp.....',
      '...pPPPPPp......',
      '...pPp.pPp......',
    ],
    light: { x: 13, y: 4, reach: 8, color: [195, 110, 255] },
    portrait: { bg: [24, 14, 34], hat: [72, 38, 128], trim: [224, 178, 64], rim: [195, 110, 255], style: 'hat' },
  },

  /** Goblin Rogue: dark charcoal hood & crimson face wrap, stealth leather, twin venom-tipped daggers. */
  GoblinRogue: {
    seed: 202,
    accent: 'venom',
    colors: {
      ...GOBLIN_SKIN,
      d: '18191e', D: '2c2e38', s: '484c5c', S: '72788e', // dark hood & steel
      k: '4a141a', K: '7a1f28', // crimson mask wrap
      q: '1a7a22', Q: '56e648', // poison venom edge
    },
    front: [
      '.....dDDd.......',
      '....dDssDd......',
      '...dDsSSsDd.....',
      '...dDsDDsDd.....',
      'gg.dDgffgDd.gg..',
      '.jgdRfgfRdgj....',
      '.bgdKkkkKdg.Q...',
      '...dKkKkKd..sQ..',
      'Q...dkkkd...s...',
      'Qs..dDDDd..sc...',
      '.s.dDsDsDd.j....',
      '.cgDdsDsdDgj....',
      '..gdDDdDDdg.....',
      '...dDcccDd......',
      '...dDc.cDd......',
      '...aac.caa......',
    ],
    side: [
      '....dDDd........',
      '...dDssDd.......',
      '..dDsSSsDd......',
      '..dDsDDsDd......',
      'gg.dDghggDd.....',
      '.jgdDghgRDd.....',
      '..gdDkKKkDd..Q..',
      '...dDkKkDd..sQ..',
      '....dkkkd...s...',
      '....dDDDd..sc...',
      '...dDsDsDd.j....',
      '...dDdsDsDgj....',
      '...dDDdDDd......',
      '....dDccDd......',
      '....dDc.cD......',
      '....aac.ca......',
    ],
    back: [
      '.....dDDd.......',
      '....dDssDd......',
      '...dDsSSsDd.....',
      '...dDssssDd.....',
      'gg.dDssssDd.gg..',
      '.jgdDssssDdgj...',
      '.bg.dDDDDd.gb...',
      '....dDssDd......',
      '....dDDDDd......',
      '...dDsDDsDd.....',
      '..dDsDDDDsDd....',
      '..dDdsDDsdDd....',
      '...dDDDDDDd.....',
      '...dDcccDd......',
      '...dDc.cDd......',
      '...aac.caa......',
    ],
    portrait: { bg: [18, 16, 22], hat: [42, 44, 54], trim: [128, 34, 44], rim: [86, 220, 72], style: 'hood' },
  },

  /** Goblin Archer: forest scout cap with red feather, leather quiver & shortbow. */
  GoblinArcher: {
    seed: 303,
    accent: 'arrow',
    colors: {
      ...GOBLIN_SKIN,
      u: '243618', U: '3c5826', z: '547834', // forest scout hood/tunic
      r: '96241c', Z: 'de4434', // red cap feather
      t: '5c3c1e', T: '8f6032', B: 'bf9866', // bow wood & string
      s: '9ea6b2', // arrowhead
    },
    front: [
      '.....uUUu..Z....',
      '....uUzzUur.....',
      '...uUzzzzUu.....',
      '...uUuuuuUu..T..',
      'gg.uUgffgUu.tTB.',
      '.jguRfgfRgu.t.B.',
      '.bgffhihffg.t.B.',
      '...bghihgb..t.B.',
      '....bgggb...t.B.',
      '...cuUUUuc..tTB.',
      '..cuUczcUuc.jT..',
      '.cuUcczccUuj....',
      '.gucUUUUUcg.....',
      '...accccca......',
      '...acc.cca......',
      '...aaa.aaa......',
    ],
    side: [
      '....uUUu..Z.....',
      '...uUzzUur......',
      '..uUzzzzUu......',
      '..uUuuuuUu...T..',
      'gg.uUghggUu.tTB.',
      '.jguUghgRgu.t.B.',
      '..gbfhihfg..t.B.',
      '...bghihgb..t.B.',
      '....bgggb...t.B.',
      '...cuUUUuc..tTB.',
      '..tcuUczcUuj.T..',
      '..tcuUcczUuj....',
      '..t.cUUUUc......',
      '....acccca......',
      '....acc.ca......',
      '....aaa.aa......',
    ],
    back: [
      '.....uUUu..Z....',
      '....uUzzUur.....',
      '...uUzzzzUu.....',
      '...uUuuuuUu.....',
      'gg.uUuuuuUu.gg..',
      '.jguUuuuuUugj...',
      '.bg.uUUUUu.gb...',
      '....bggggb..s...',
      '...cuUUUUctT....',
      '..cuUzzzzUt.....',
      '..cuUzzzzUt.....',
      '..cuUuuuuUuc....',
      '...cUUUUUUc.....',
      '...accccca......',
      '...acc.cca......',
      '...aaa.aaa......',
    ],
    portrait: { bg: [20, 26, 16], hat: [58, 86, 38], trim: [210, 62, 46], rim: [185, 148, 88], style: 'cap' },
  },

  /** Goblin Shaman: bone skull headdress with feathers, hide cloak, glowing emerald spirit totem. */
  GoblinShaman: {
    seed: 404,
    accent: 'spirit',
    colors: {
      ...GOBLIN_SKIN,
      k: '7a705c', K: 'b8ae96', W: 'e8dfc8', // bone skull mask & charms
      r: 'a62c1c', y: 'e6a828', // tribal feathers
      n: '3b2416', N: '5e3a22', // hide cloak
      q: '1a8c5a', Q: '5cf0a2', O: 'd6ffee', // spirit flame totem
    },
    front: [
      '...r.kWWk.y.....',
      '...rkWWWWky.....',
      '....kWkkWk...Q..',
      '....kWWWWk..QOQ.',
      'gg..kWkkWk..kWk.',
      '.jg.kRkkRk..KWK.',
      '.bgffhihffg..n..',
      '...bghihgb...N..',
      '....kKkKk....n..',
      '...nNKKKNn...N..',
      '..nNnnKnnNn.gn..',
      '.nNnnnKnnnNj....',
      '.gnNnnnnnNg..N..',
      '...nNcccNn...n..',
      '...nNc.cNn...N..',
      '...aaa.aaa...n..',
    ],
    side: [
      '..r.kWWk.y......',
      '..rkWWWWky......',
      '...kWkkWk....Q..',
      '...kWWWWk...QOQ.',
      'gg..kWkkWk..kWk.',
      '.jg.kWkkRk..KWK.',
      '..gbfhihfg...n..',
      '...bghihgb...N..',
      '....kKkKk....n..',
      '....nNKKNn...N..',
      '...nNnnKnnN.gn..',
      '...nNnnnKnNj....',
      '...nNnnnnNn..N..',
      '....nNccNn...n..',
      '....nNc.cN...N..',
      '....aaa.aa...n..',
    ],
    back: [
      '...r.kWWk.y.....',
      '...rkWWWWky.....',
      '....kKKKKk......',
      '...kKKKKKKk.....',
      'gg.bggggggb.gg..',
      '.jgbghhhhgbjg...',
      '.bg.bggggb.gb...',
      '....nNNNNn......',
      '...nNnnnnNn.....',
      '..nNnnKKnnNn....',
      '..nNnnnnnnNn....',
      '.nNnnnnnnnnNn...',
      '.nNnnnnnnnnNn...',
      '...nNcccNn......',
      '...nNc.cNn......',
      '...aaa.aaa......',
    ],
    light: { x: 13, y: 3, reach: 8, color: [80, 240, 155] },
    portrait: { bg: [16, 26, 20], hat: [196, 188, 166], trim: [224, 160, 42], rim: [86, 240, 155], style: 'skull' },
  },

  /** Goblin Brute: hulking brawler with horned iron helm, spiked pauldron, war belt and massive studded club. */
  GoblinBrute: {
    seed: 505,
    accent: 'smash',
    colors: {
      ...GOBLIN_SKIN,
      d: '24272c', D: '424752', s: '6e7686', S: 'aeb6c4', // iron helm, spikes & pauldron
      t: '3d2514', T: '663e20', W: '8a5830', // heavy wooden war-club
      x: '8a3024', // scar / war paint
    },
    front: [
      '...S.dDDd.S..s..',
      '...sdDssDds.tWt.',
      '....dDsSDd..sWTs',
      '...dDDDDDDd.tWt.',
      'gg.bghllhgb.tTt.',
      '.jgbRfgfRgb..t..',
      '.bgfhxihhfg..t..',
      '..bbghihgbb..t..',
      '..dDsbggbccc.t..',
      '.dDsSbhhibc.gt..',
      '.dDsSbhhibc.j...',
      '.gdsSbhhibcg....',
      '.gg.abbbba.g....',
      '...aDccccDa.....',
      '...acc..cca.....',
      '..aaaa..aaaa....',
    ],
    side: [
      '..S.dDDd.S...s..',
      '..sdDssDds..tWt.',
      '...dDsSDd...sWTs',
      '..dDDDDDDd..tWt.',
      'gg.bghllhgb.tTt.',
      '.jgbghfgRgb..t..',
      '..gbfhihfg...t..',
      '...bghihgb...t..',
      '...dDsggb....t..',
      '..dDsSbhib..gt..',
      '..dDsSbhib..j...',
      '..gdsSbhibg.....',
      '...abbbbba......',
      '...aDcccDa......',
      '...acc.cca......',
      '..aaaa.aaa......',
    ],
    back: [
      '...S.dDDd.S.....',
      '...sdDssDds.....',
      '....dDssDd......',
      '...dDDDDDDd.....',
      'gg.dDDDDDDd.gg..',
      '.jgbghhhhgbjg...',
      '.bg.bggggb.gb...',
      '..dDdbggbdDd....',
      '.dDsSbggbSsDd...',
      '.dDsSbggbSsDd...',
      '.dDsSbggbSsDd...',
      '.gdsSbbbbSsdg...',
      '...abbbbbba.....',
      '...aDccccDa.....',
      '...acc..cca.....',
      '..aaaa..aaaa....',
    ],
    portrait: { bg: [28, 16, 14], hat: [76, 82, 94], trim: [180, 188, 202], rim: [215, 110, 56], style: 'helm' },
  },
}

/** Renders one 16x16 frame from an ASCII grid with subtle organic pixel grain & optional glow light. */
function renderGrid(g, rows, frameIdx, isNod = false) {
  const img = Array.from({ length: N }, () => Array(N).fill(null))
  const light = g.light
  const power = light ? [0.35, 0.45, 0.55, 0.48, 0.38][frameIdx % 5] : 0
  rows.forEach((row, y) => {
    if (row.length !== N) throw new Error(`row ${y} width ${row.length} !== ${N}: "${row}"`)
    ;[...row].forEach((ch, x) => {
      if (ch === '.') return
      const hexStr = g.colors[ch]
      if (!hexStr) throw new Error(`Missing color "${ch}"`)
      const base = hex(hexStr)
      const isBright = 'RYOoQ'.includes(ch)
      const shade = isBright ? 1 : 0.94 + noise(x, y, g.seed) * 0.12
      const lit = !light || isBright ? 0 : power * Math.max(0, 1 - Math.hypot(x - light.x, y - light.y) / light.reach)
      const rgb = base.map((v, i) => Math.max(0, Math.min(255, Math.round(v * shade + (light ? light.color[i] * lit * (0.25 + v / 400) : 0)))))
      img[y][x] = [...rgb, 255]
    })
  })
  // Subtle nod / weapon bob matching Goblin & GoblinMarauder idle rhythm
  if (isNod) {
    const out = img.map((r) => [...r])
    for (let y = 2; y <= 7; y++) for (let x = 3; x <= 12; x++) if (img[y][x] && img[y - 1][x]) out[y][x] = img[y - 1][x]
    return out
  }
  if (frameIdx === 1) {
    // 1px chest breath / arm shift on frame 1
    const out = Array.from({ length: N }, () => Array(N).fill(null))
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const p = img[y][x]
      if (!p) continue
      const ny = y >= 13 ? y : Math.max(0, y - (x >= 12 || x <= 2 ? 1 : 0))
      out[ny][x] = p
    }
    return out
  }
  return img
}

const mirror = (img) => img.map((r) => [...r].reverse())
const gridToBuf = (img) => {
  const b = Buffer.alloc(N * N * 4)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (img[y][x]) b.set(img[y][x], (y * N + x) * 4)
  return b
}

/** Builds the 32x24 x (3 frames x 4 dirs) attack sheet with class-specific combat VFX. */
function buildAttackSheet(g) {
  const front0 = renderGrid(g, g.front, 0)
  const right0 = renderGrid(g, g.side, 0)
  const left0 = mirror(right0)
  const back0 = renderGrid(g, g.back, 0)

  const blank = () => Array.from({ length: AH }, () => Array(AW).fill(null))
  const put = (i, x, y, rgba) => {
    const a = Math.round(x) + OX, b = Math.round(y) + OY
    if (a >= 0 && a < AW && b >= 0 && b < AH) i[b][a] = rgba
  }
  const stamp = (i, src, dx, dy, pick = () => true) =>
    src.forEach((r, y) => r.forEach((p, x) => p && pick(x, y) && put(i, x + dx, y + dy, p)))
  const crouch = (i, src, dx, dy) => {
    stamp(i, src, dx, dy, (_x, y) => y >= 14)
    stamp(i, src, dx, dy + 1, (_x, y) => y < 14)
  }
  const line = (i, x0, y0, x1, y1, rgba) => {
    const steps = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0))
    for (let k = 0; k <= steps; k++) put(i, x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps, rgba)
  }
  const burst = (i, cx, cy, r, palHex) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy)
      if (d > r) continue
      const c = d < r * 0.4 ? palHex[2] : d < r * 0.75 ? palHex[1] : palHex[0]
      put(i, cx + dx, cy + dy, [...hex(c), 255])
    }
  }
  const slashArc = (i, cx, cy, r, a0, a1, palHex) => {
    for (let k = 0; k <= 1; k += 0.01) {
      const a = ((a0 + (a1 - a0) * k) * Math.PI) / 180
      const c = k > 0.65 ? palHex[2] : k > 0.3 ? palHex[1] : palHex[0]
      for (let t = 0; t <= 1.8; t += 0.45) put(i, cx + Math.cos(a) * (r - t), cy + Math.sin(a) * (r - t), [...hex(c), 255])
    }
  }

  // Direction vectors (down, left, right, up)
  const DIRS = [
    { src: front0, dx: 0, dy: 1, vx: 0, vy: 1, a0: 15, a1: 165 },
    { src: left0, dx: -1, dy: 0, vx: -1, vy: 0, a0: 105, a1: 255 },
    { src: right0, dx: 1, dy: 0, vx: 1, vy: 0, a0: -75, a1: 75 },
    { src: back0, dx: 0, dy: -1, vx: 0, vy: -1, a0: 195, a1: 345 },
  ]

  const fxPals = {
    arcane: ['5220a0', 'b85cff', 'f6e0ff'],
    venom: ['1a6e22', '56e648', 'd8ffd0'],
    arrow: ['6b4420', 'c8a472', 'eef4ff'],
    spirit: ['167a4e', '58f0a0', 'e2fff0'],
    smash: ['6b5848', 'c8b8a4', 'fff4d8'],
  }
  const fp = fxPals[g.accent]

  const rows = DIRS.map(({ src, dx, dy, vx, vy, a0, a1 }) => {
    // Frame 0: wind-up (pull back slightly + charge glow/draw)
    const f0 = blank()
    stamp(f0, src, -dx * 2, -dy)
    if (g.accent === 'arcane' || g.accent === 'spirit') {
      burst(f0, 8 + vx * 4, 5 + vy * 3, 2.6, fp)
    } else if (g.accent === 'arrow') {
      line(f0, 8 - vx * 2, 8 - vy * 2, 8 + vx * 4, 8 + vy * 4, [...hex(fp[1]), 255])
    }

    // Frame 1: strike (lunge forward + distinct class VFX, clamped cleanly inside 32x24 frame!)
    const f1 = blank()
    if (dy === 0) crouch(f1, src, dx * 2, 0)
    else stamp(f1, src, dx * 2, dy)
    // Keep downward VFX inside y <= 14 (y + OY <= 22) so bolts, arrows and bursts never clip the bottom
    const reachX = vx * 10
    const reachY = vy > 0 ? 6 : vy < 0 ? -9 : 0
    if (g.accent === 'arcane' || g.accent === 'spirit') {
      line(f1, 8 + vx * 2, 8 + (vy > 0 ? 1 : vy * 2), 8 + reachX, 8 + reachY, [...hex(fp[1]), 255])
      burst(f1, 8 + reachX, 8 + reachY, 3.6, fp)
    } else if (g.accent === 'venom') {
      slashArc(f1, 8 + vx * 2, 7 + (vy > 0 ? 1 : vy * 2), 9, a0, a1, fp)
      slashArc(f1, 8 + vx * 3, 8 + (vy > 0 ? 1 : vy * 3), 6.5, a1, a0, fp)
    } else if (g.accent === 'arrow') {
      const [sx, sy] = [8 + vx * 2, 8 + (vy > 0 ? 1 : vy * 2)]
      const [ex, ey] = [8 + vx * 12, 8 + (vy > 0 ? 7 : vy * 11)]
      line(f1, sx, sy, ex, ey, [...hex(fp[1]), 255])
      put(f1, ex, ey, [...hex(fp[2]), 255])
      put(f1, ex - vx, ey - vy, [...hex(fp[2]), 255])
      put(f1, sx, sy, [...hex('de4434'), 255])
    } else {
      slashArc(f1, 8 + vx * 2, 7 + (vy > 0 ? 1 : vy * 2), 9.5, a0 - 15, a1 + 15, fp)
      burst(f1, 8 + vx * 9, 8 + (vy > 0 ? 5 : vy * 8), 3.0, fp)
    }

    // Frame 2: recovery (settle back + fading trail)
    const f2 = blank()
    stamp(f2, src, dx, dy)
    if (g.accent === 'arcane' || g.accent === 'spirit') {
      burst(f2, 8 + reachX, 8 + reachY, 2.0, fp)
    } else if (g.accent === 'venom' || g.accent === 'smash') {
      slashArc(f2, 8 + vx * 2, 7 + (vy > 0 ? 1 : vy * 2), 9, (a0 + a1) / 2, a1, [fp[0], fp[0], fp[1]])
    } else if (g.accent === 'arrow') {
      line(f2, 8 + vx * 6, 8 + (vy > 0 ? 4 : vy * 6), 8 + vx * 13, 8 + (vy > 0 ? 7 : vy * 12), [...hex(fp[2]), 255])
    }
    return [f0, f1, f2]
  })

  const sw = AW * 3, sh = AH * 4
  const buf = Buffer.alloc(sw * sh * 4)
  rows.forEach((fs, r) => fs.forEach((img, f) =>
    img.forEach((lineRow, y) => lineRow.forEach((p, x) => { if (p) buf.set(p, ((r * AH + y) * sw + f * AW + x) * 4) }))))
  return { w: sw, h: sh, buf }
}

/** Builds an 8-frame 16x16 death GIF: hit flash, collapse downward, puff of dark-green smoke & fading dust. */
function buildDeathFrames(g) {
  const base = renderGrid(g, g.front, 0)
  const SMOKE = [hex('1a2c14'), hex('345224'), hex('6a8a52')]
  const frames = []
  for (let f = 0; f < 8; f++) {
    const buf = Buffer.alloc(N * N * 4)
    const sink = f <= 1 ? 0 : Math.min(10, (f - 1) * 2)
    const alpha = f < 4 ? 255 : Math.max(0, Math.round(255 * (1 - (f - 3) / 5)))
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const p = base[y][x]
      if (!p) continue
      const ny = y + sink
      if (ny >= N) continue
      if (f >= 4 && noise(x, y, g.seed + f) < (f - 3) * 0.18) continue
      let rgb = p.slice(0, 3)
      if (f === 0) rgb = rgb.map((v, i) => Math.min(255, i === 0 ? v + 140 : v + 40)) // red hit flash
      else if (f >= 3) rgb = rgb.map((v) => Math.round(v * (1 - (f - 2) * 0.12)))
      buf.set([...rgb, alpha], (ny * N + x) * 4)
    }
    // Rising green/ash puffs as the goblin collapses
    if (f >= 2 && f <= 6) {
      const puffAlpha = Math.round(220 * (1 - (f - 2) / 5))
      for (const [px, py] of [[4, 12 - f], [11, 13 - f], [7, 10 - f], [9, 14 - f]]) {
        if (py >= 0 && py < N && px >= 0 && px < N) buf.set([...SMOKE[f % 3], puffAlpha], (py * N + px) * 4)
      }
    }
    frames.push(buf)
  }
  return Buffer.concat(frames)
}

/** Paints a 24x24 dark-fantasy painterly goblin portrait matching Goblin.png & GoblinMarauder.png. */
function goblinPortrait(g) {
  const S = 24
  const buf = Buffer.alloc(S * S * 3)
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)))
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)))
  const { bg, hat, trim, rim, style } = g.portrait
  const SKIN_D = [24, 48, 14], SKIN_M = [82, 126, 44], SKIN_HI = [152, 198, 108]
  const EYE = [225, 42, 18]

  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const key = Math.max(0, Math.min(1, 1.05 - (x - 4) / 15 - Math.abs(y - 9) / 24))
    const grain = (noise(x, y, g.seed + 50) - 0.5) * 18
    let c = mix(bg, bg.map((v) => v + 24), Math.max(0, 0.8 - Math.hypot((x - 10) / 16, (y - 10) / 16)))

    // Pointy goblin ears sticking out on sides (rows 10..13)
    const earL = y >= 10 && y <= 13 && x <= 5 && x >= 1 && Math.abs(y - 11.5) <= (x - 0.5) * 0.45
    const earR = y >= 10 && y <= 13 && x >= 18 && x <= 22 && Math.abs(y - 11.5) <= (22.5 - x) * 0.45
    if (earL || earR) c = mix(SKIN_D, SKIN_M, key * 0.9)

    // Shoulders/outfit
    if (Math.hypot((x - 11.5) / 12, (y - 26) / 9) < 1) {
      c = mix(hat.map((v) => v * 0.4), hat, key * 0.9)
      if (Math.abs(x - 11.5) < 2 && y >= 20) c = mix(c, trim, 0.7)
    }

    // Goblin head
    const headD = Math.hypot((x - 11.5) / 6.6, (y - 12.2) / 8.0)
    if (headD < 1) {
      const lit = Math.max(0, Math.min(1, key * 0.95 + Math.sqrt(1 - headD * headD) * 0.3 - 0.1))
      c = mix(SKIN_D, SKIN_M, lit)
      if (lit > 0.6) c = mix(c, SKIN_HI, (lit - 0.6) * 1.5)
      // Heavy brow shadow + fierce glowing red goblin eyes (row 10..11)
      if (y === 9 && x >= 6 && x <= 17) c = mix(c, SKIN_D, 0.65)
      if (y >= 10 && y <= 11 && ((x >= 7 && x <= 9) || (x >= 14 && x <= 16))) c = mix(EYE, [255, 110, 40], y === 10 ? 0.4 : 0)
      // Long sharp goblin nose
      if (x === 11 && y >= 10 && y <= 14) c = mix(c, SKIN_HI, 0.6)
      if (x === 12 && y >= 11 && y <= 14) c = mix(c, SKIN_D, 0.55)
      // Snarling grin
      if (y === 16 && x >= 8 && x <= 15) c = x % 2 ? [210, 200, 175] : [32, 18, 12]
      // Rogue crimson face mask covering lower face
      if (style === 'hood' && y >= 13) c = mix(trim.map((v) => v * 0.45), trim, lit * 0.95)
      // Shaman bone skull mask covering upper face
      if (style === 'skull' && y >= 4 && y <= 12) {
        const socket = y >= 9 && y <= 11 && ((x >= 7 && x <= 9) || (x >= 14 && x <= 16))
        c = socket ? EYE : mix([80, 74, 62], hat, lit * 1.05)
      }
    }

    // Class headgear
    if (style === 'hat') {
      const cone = y <= 8 && Math.abs(x - 11.5) <= (y + 0.5) * 0.95
      const brim = y >= 7 && y <= 9 && Math.abs(x - 11.5) <= 9.5
      if (cone || brim) c = y === 7 && cone ? mix(hat, trim, 0.85) : mix(hat.map((v) => v * 0.4), hat, key * 1.05)
    } else if (style === 'hood' && (y <= 8 || (y <= 15 && (x <= 5 || x >= 18))) && headD < 1.25) {
      c = mix(hat.map((v) => v * 0.45), hat, key)
    } else if (style === 'cap' && y <= 8 && headD < 1.15) {
      c = mix(hat.map((v) => v * 0.45), hat, key * 1.05)
      if (x >= 16 && x <= 18 && y >= 2 && y <= 6) c = trim // red scout feather
    } else if (style === 'helm' && y <= 8 && headD < 1.12) {
      c = mix(hat.map((v) => v * 0.4), trim, key * 0.95)
    }

    // Subtle rim light
    const rimAmt = Math.max(0, 1 - Math.hypot((x - 20) / 10, (y - 10) / 12)) * 0.25
    c = mix(c, rim, rimAmt)
    const i = (y * S + x) * 3
    buf[i] = clamp(c[0] + grain); buf[i + 1] = clamp(c[1] + grain); buf[i + 2] = clamp(c[2] + grain)
  }
  return sharp(buf, { raw: { width: S, height: S, channels: 3 } }).png()
}

if (isMain(import.meta.url)) {
  const dir = join(ROOT, 'public/assets/monsters')
  mkdirSync(join(dir, 'portraits'), { recursive: true })

  for (const [id, g] of Object.entries(GOBLINS)) {
    // 1. 5-frame idle GIF
    const idleFrames = [0, 1, 2, 3, 4].map((f) => renderGrid(g, g.front, f, f === 3))
    await sharp(Buffer.concat(idleFrames.map(gridToBuf)), { raw: { width: N, height: N * 5, channels: 4, pageHeight: N } })
      .gif({ delay: IDLE_DELAYS, loop: 0, dither: 0, keepDuplicateFrames: true })
      .toFile(join(dir, `${id}.gif`))

    // 2. Turn sheet: rows left, right, up x 5 frames (80x48)
    const rightFrames = [0, 1, 2, 3, 4].map((f) => renderGrid(g, g.side, f, f === 3))
    const leftFrames = rightFrames.map(mirror)
    const upFrames = [0, 1, 2, 3, 4].map((f) => renderGrid(g, g.back, f, f === 3))
    const tw = N * 5, th = N * 3
    const tbuf = Buffer.alloc(tw * th * 4)
    ;[leftFrames, rightFrames, upFrames].forEach((rowFrames, r) =>
      rowFrames.forEach((img, f) =>
        img.forEach((lineRow, y) => lineRow.forEach((p, x) => { if (p) tbuf.set(p, ((r * N + y) * tw + f * N + x) * 4) }))))
    await sharp(tbuf, { raw: { width: tw, height: th, channels: 4 } }).png().toFile(join(dir, `${id}_turn.png`))

    // 3. Attack sheet: rows down, left, right, up x 3 frames (96x96)
    const atk = buildAttackSheet(g)
    await sharp(atk.buf, { raw: { width: atk.w, height: atk.h, channels: 4 } }).png().toFile(join(dir, `${id}_attack.png`))

    // 4. 8-frame death GIF
    await sharp(buildDeathFrames(g), { raw: { width: N, height: N * 8, channels: 4, pageHeight: N } })
      .gif({ delay: DEATH_DELAYS, loop: 0, dither: 0, keepDuplicateFrames: true })
      .toFile(join(dir, `${id}_death.gif`))

    // 5. 24x24 portrait
    await goblinPortrait(g).toFile(join(dir, `portraits/${id}.png`))
    console.log(`${id}: idle + turn + attack + death + portrait`)
  }
}
