// The goblin clan: Goblin Mage, Rogue, Archer, Shaman and Brute, painted over the original Goblin's own pixels (its idle GIF, its side
// pose and its back) so they keep its bald dome, red eyes, outline and shading; only clothes, headgear and what they hold change.
// For each: <Image>.gif (5-frame idle), <Image>_turn.png, <Image>_attack.png, <Image>_death.gif and portraits/<Image>.png (16x16).
//   node tools/sprites/gen-goblin-clan.mjs     then `npm run assets`
import { join } from 'node:path'
import { isMain, OUT, ROOT, sharp } from './env.mjs'
import { frame, M, PAL } from './monster-parts.mjs'

export const N = 16
export const IDLE_DELAYS = [1000, 500, 200, 200, 500]
const DEATH_DELAYS = [200, 200, 100, 100, 100, 100]
export const [AW, AH, OX, OY] = [32, 24, 8, 8]

export const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
export const noise = (x, y, s = 0) => { const n = Math.sin((x + s * 17) * 127.1 + (y + s * 11) * 311.7) * 43758.5453; return n - Math.floor(n) }
export const blank = (w = N, h = N) => Array.from({ length: h }, () => Array(w).fill(null))
export const copy = (img) => img.map((r) => [...r])
export const mirror = (img) => img.map((r) => [...r].reverse())
export const lum = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]
/** The shading of rows a..b slides 1px down inside a still outline: the goblins' nod. */
export const nod = (img, a, b) => img.map((r, y) => r.map((p, x) => (y > a && y <= b && p && img[y - 1][x] ? img[y - 1][x] : p)))

const SKIN = { ...PAL.Goblin, R: '8a2c10', Y: 'e0401c' }

/**
 * Paints `grid` over `img`: `.` keeps, `_` erases, a ramp letter takes the shade of that ramp matching the light of the pixel below
 * (so clothes follow the original's shading), any other letter is that colour. `dx`/`dy` move the grid.
 */
export function paint(img, g, grid, { dx = 0, dy = 0, under = false, seed = 0 } = {}) {
  grid.forEach((row, gy) => [...row].forEach((ch, gx) => {
    const [x, y] = [gx + dx, gy + dy]
    if (ch === '.' || y < 0 || y >= img.length || x < 0 || x >= img[0].length) return
    if (ch === '_') { img[y][x] = null; return }
    if (under && img[y][x]) return
    const ramp = g.ramps?.[ch]
    let c
    if (ramp) {
      const below = img[y][x], t = below ? Math.max(0, Math.min(0.999, (lum(below) - 22) / 135)) : 0.45
      c = hex(g.colors[ramp[Math.floor(t * ramp.length)]])
    } else {
      const h = g.colors[ch] ?? (g.base ?? SKIN)[ch]
      if (!h) throw new Error(`${g.id}: no colour "${ch}"`)
      c = hex(h)
    }
    const k = 0.96 + noise(x, y, (g.seed ?? 0) + seed) * 0.08
    img[y][x] = [...c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))), 255]
  }))
  return img
}

/** The original's front frame `n` without its knife and shield. */
async function bareFront(n) {
  const f = await frame('Goblin', n)
  return f.map((r, y) => r.map((p, x) => {
    if (!p) return null
    if (p[0] === 0x28 && p[1] === 0x28 && p[2] === 0x28) return null
    if (n === 1 ? (x <= 3 && y >= 8 && y <= 12) || (y === 8 && x === 4) : x <= 3 && y >= 10 && y <= 14) return null
    return p
  }))
}
const sideBody = () => paint(blank(), { colors: {} }, M.Goblin.side)
/** From behind: the bare front mirrored, its face covered by the back of the head. */
const backBody = (front) => {
  const i = mirror(front)
  for (const [y, x, s] of M.Goblin.back) paint(i, { colors: {} }, ['.'.repeat(x) + s], { dy: y })
  return i
}

/**
 * Each goblin: `colors` (letters over the goblin's own palette), `ramps` (letters shaded by the light below), and per view a `look`
 * painted over the body (clothes, headgear) and `held` things, raised in the arms-up idle frame. `held` may be a function of the frame.
 */
const CLAN = {
  /** Goblin Mage: a crooked wizard hat over the dome, violet robe with a gold seam and a gnarled staff topped by a crackling orb. */
  GoblinMage: {
    seed: 11,
    colors: { p: '231238', P: '3b1f62', V: '5a3196', v: '7a4cc0', y: '8a6418', K: 'd2a540', w: '4a2c12', W: '7a5228', o: 'a050f0', O: 'f0d4ff', X: 'c784ff' },
    ramps: { '1': ['p', 'P', 'V', 'v'] },
    front: {
      look: [
        '......__pV______',
        '....__pPVVv_....',
        '....pPPVVVVp....',
        '..p1PPKyKKP1Pp..',
        '...bbbfhihfbb...',
        '.....bi.........',
        '.....oX..Xo.....',
        '................',
        '.....111111.....',
        '....a11K111a....',
        '.....11K111.....',
        '.....11K111.....',
        '.....11K111.....',
        '....p11K111p....',
        '....p11K111p....',
        '....pPpKPpPp....',
      ],
      held: (n) => [
        '.............' + (n === 2 || n === 3 ? 'O' : 'X') + '..',
        '............oOo.',
        '.............o..',
        '............wW..',
        '.............W..',
        '.............w..',
        '.............W..',
        '.............w..',
        '.............W..',
        '..' + (n % 2 ? 'o' : 'X') + '..........w..',
        '.' + (n % 2 ? 'oOo' : 'XOX') + '.........W..',
        '..o..........w..',
        '.............w..',
        '.............W..',
      ],
      heldAt: 1,
    },
    side: {
      look: [
        '......pV._......',
        '....pPVVv_......',
        '...pPPVVVVp.....',
        '.p1PPKKyKP1Pp...',
        '...bbfhihfbb....',
        '..........X.....',
        '................',
        '................',
        '.....1111.......',
        '....a11K1a......',
        '....111K11......',
        '....111K11......',
        '....p11K11p.....',
        '....p11K11p.....',
        '....pPPKPPp.....',
      ],
      held: (n) => ['', '', '..............' + (n === 2 || n === 3 ? 'O' : 'X'), '.............oOo', '..............o', '.............wW', '..............W', '..............w',
        '..............W', '..............w', '.............jW', '..............w', '..............W', '..............w', '..............W'],
    },
    back: {
      look: [
        '......_Vp__.....',
        '....__vVVPp_....',
        '....pVVVVPPp....',
        '..p1PKKyKPP1p...',
        '',
        '',
        '',
        '',
        '.....111111.....',
        '....a111111a....',
        '.....111111.....',
        '.....111111.....',
        '.....111111.....',
        '....p111111p....',
        '....p111111p....',
        '....pPpPPpPp....',
      ],
      held: (n) => ['', '', '..' + (n === 2 || n === 3 ? 'O' : 'X'), '.oOo', '..o', '..Ww', '..W', '..w', '..W', '..w', '..W', '..w', '..W', '..w'],
    },
    attack: 'arcane',
    portrait: {
      tint: [88, 40, 150], eyes: ['b060ff', 'f0d4ff'],
      look: [
        '1111111111111111',
        '1111111111111111',
        'KyKKyKKyKKyKKyKK',
      ],
    },
  },

  /** Goblin Rogue: a black eye-mask knotted behind the dome, crimson neckerchief, dark leathers and two venom-smeared knives. */
  GoblinRogue: {
    seed: 22,
    colors: { k: '141318', K: '2a2830', s: '4c4a58', x: '5a1620', X: '9c2a34', S: 'c4c8d4', t: '3a2410', q: '1e8a22', Q: '7af060', Y: 'ff5a24' },
    ramps: { '1': ['k', 'K', 's'], '2': ['x', 'X'] },
    front: {
      look: [
        '',
        '',
        '',
        '',
        '................',
        'k...............',
        'kkkKKYRKKRYKKkk.',
        'k..kKKkkkkKKk...',
        '....2222222.....',
        '....a2X22a......',
        '....111111......',
        '....h11111i.....',
        '....a1s11a......',
        '....kKsKKKk.....',
      ],
      held: [
        '',
        '',
        '',
        '',
        '',
        '',
        '..............Q.',
        '.Q............S.',
        '.S............S.',
        '.S...........qS.',
        '.tS...........t.',
        '..t.............',
        '..q.............',
      ],
      heldAt: 1,
    },
    side: {
      look: [
        '', '', '', '', '',
        'kk..............',
        '.kkKKKKKKYRK....',
        '...KKkkkkkK.....',
        '.....2222.......',
        '....a2X22a......',
        '....111111......',
        '....h1111b......',
        '....a1s11a......',
        '....kKsKKk......',
      ],
      held: ['', '', '', '', '', '', '', '...............Q', '..............S', '.............S', '............tS', '............t.', '............q'],
    },
    back: {
      look: [
        '', '', '', '',
        '................',
        '..kk..........kk',
        '...kKKKKKKKKKk..',
        '.......kk.......',
        '.....222222.....',
        '....a222222a....',
        '....11111111....',
        '....11111111....',
        '....a111111a....',
        '....kKKKKKKk....',
      ],
      held: ['', '', '', '', '', '', '.Q............Q.', '.S............S.', '.S............S.', '.Sq..........qS.', '.t............t.'],
    },
    attack: 'venom',
    portrait: {
      tint: [40, 30, 50], eyes: ['ff3818', 'ffb070'],
      look: [
        '', '', '',
        '1111..11111..111',
        '1111..11111..111',
        '', '', '', '', '', '',
        '...2222222222...',
        '.22222222222222.',
        '2222222222222222',
        '2222222222222222',
        '2222222222222222',
      ],
    },
  },

  /** Goblin Archer: a red feather tucked behind the ear, a quiver strap across the chest, a quiver on the back and a short bow. */
  GoblinArcher: {
    seed: 33,
    colors: { u: '3a200c', U: '6a3e18', t: '5c3c1e', T: '9a6a34', B: 'c8a46a', D: 'e8e2cc', r: '8a2014', Z: 'e04830', S: 'c0c4cc' },
    ramps: { '1': ['u', 'U'] },
    front: {
      look: [
        '..........DZ....',
        '...........Zr...',
        '............Z...',
        '................',
        '................',
        '................',
        '................',
        '................',
        '....1...........',
        '....a1......',
        '.....1U.........',
        '......1U........',
        '.......1U.......',
        '....aUUTUUa.....',
      ],
      held: [
        '',
        '',
        '',
        '',
        '',
        '..T.............',
        '.Tt.............',
        '.T.D............',
        'T..D............',
        'T..D............',
        'T..D............',
        '.T.D............',
        '.Tt.............',
        '..T.............',
      ],
      heldAt: 1,
    },
    side: {
      look: [
        '..Z.............',
        '.ZrD............',
        '..Z.............',
        '', '', '', '', '',
        '.....1..........',
        '....a1U.........',
        '.....U1.........',
        '....1..U........',
        '................',
        '....aUUTUa......',
      ],
      held: ['', '', '', '', '', '', '.............T', '............Tt', '............T.D', '...........T..D', '...........T..D', '............T.D', '............Tt', '.............T'],
    },
    back: {
      look: [
        '....ZD....D.D...',
        '...rZ....DZDZ...',
        '...Z.....TUUT...',
        '.........uUTu...',
        '........uUTu....',
        '........uUu.....',
        '.......uUu......',
        '......uUu.......',
        '.....uUu........',
        '....auU.........',
        '................',
        '................',
        '................',
        '....aUUTUUa.....',
      ],
      held: ['', '', '', '', '', '.............T..', '.............tT.', '............D.T.', '............D..T', '............D..T', '............D..T', '............D.T.', '.............tT.', '.............T..'],
    },
    attack: 'arrow',
    portrait: {
      tint: [40, 90, 30], eyes: ['e83018', 'ffa060'],
      look: [
        '............ZD..',
        '.............Zr.',
        '..............Z.',
        '', '', '', '', '', '', '', '',
        '1............D.D',
        '11..........DZDZ',
        '.11.........TUUT',
        '..11........uUUu',
        '...11.......uUUu',
      ],
    },
  },

  /** Goblin Shaman: a horned beast skull worn on the dome, bone war paint, a necklace of teeth and a totem burning with spirit fire. */
  GoblinShaman: {
    seed: 44,
    colors: { k: '6e6450', K: 'b4a888', W: 'ece2c8', n: '3b2416', N: '6a4428', r: 'a62c1c', y: 'e6a828', w: '4a2c12', q: '138a52', Q: '54f0a0', O: 'd8ffee' },
    ramps: { '1': ['n', 'N'], '2': ['k', 'K', 'W'] },
    front: {
      look: [
        '...k.2222.k.....',
        '...kk2kk2kk.....',
        '.....2222.......',
        '......kk........',
        '.......WW.......',
        '..W.........W...',
        '.....QQ..QQ.....',
        '................',
        '................',
        '....aW.W.W.Wa...',
        '................',
        '................',
        '................',
        '....a111111a....',
        '.....1n..n1.....',
      ],
      held: (n) => [
        '',
        '............' + ['.Q.', 'Q.Q', '.QQ', 'QQ.', '.Q.'][n],
        '............' + ['QOQ', '.OQ', 'QO.', 'QOQ', 'QOQ'][n],
        '............qKq.',
        '.............w..',
        '............rwy.',
        '.............w..',
        '.............w..',
        '.............w..',
        '.............w..',
        '.............w..',
        '.............w..',
        '.............w..',
        '.............w..',
        '.............w..',
      ],
      heldAt: 0,
    },
    side: {
      look: [
        '...k2222.k......',
        '..kk2kk22kk.....',
        '....2222........',
        '.....kk.........',
        '........WW......',
        '..........W.....',
        '..........Q.....',
        '................',
        '................',
        '....a.W.W.Wa....',
        '', '', '',
        '....a11111a.....',
      ],
      held: (n) => ['', '.............' + ['.Q.', 'Q.Q', '.QQ', 'QQ.', '.Q.'][n], '.............' + ['QOQ', '.OQ', 'QO.', 'QOQ', 'QOQ'][n], '.............qKq', '..............w',
        '.............rwy', '..............w', '..............w', '..............w', '..............w', '..............w', '..............w', '..............w', '..............w', '..............w'],
    },
    back: {
      look: [
        '.....k.2222.k...',
        '.....kk2kk2kk...',
        '.......2222.....',
        '........kk......',
        '',
        '',
        '',
        '',
        '.....111111.....',
        '....a111111a....',
        '....11111111....',
        '....11111111....',
        '.....1.11.1.....',
        '....a111111a....',
      ],
      held: (n) => ['', '.' + ['.Q.', 'Q.Q', '.QQ', 'QQ.', '.Q.'][n], '.' + ['QOQ', '.OQ', 'QO.', 'QOQ', 'QOQ'][n], '.qKq', '..w', '.rwy', '..w', '..w', '..w', '..w', '..w', '..w', '..w', '..w', '..w'],
    },
    attack: 'spirit',
    portrait: {
      tint: [30, 110, 90], eyes: ['3ce890', 'd8ffee'],
      look: [
        '2222222222222222',
        'k22222222222222k',
        '', '', '', '',
        '.WW..........WW.',
        '..WW........WW..',
        '...W........W...',
        '', '', '',
        '......W.W.......',
        '.....W.W.W......',
      ],
    },
  },

  /** Goblin Brute: a stitched scar across the dome, a spiked iron pauldron, an iron-buckled belt and a huge studded club. */
  GoblinBrute: {
    seed: 55,
    colors: { d: '25282e', D: '454b56', s: '767e8e', S: 'b8c0cc', t: '3a2212', T: '64391c', W: '8e5a30', x: '5a1a12', X: 'b03a26' },
    ramps: { '1': ['d', 'D', 's', 'S'] },
    front: {
      look: [
        '................',
        '......X.........',
        '.....xXx........',
        '......xXx.......',
        '.......xX.......',
        '................',
        '..S..YR..RY.....',
        '.Sd1S...........',
        '.d111...........',
        '..d11...........',
        '................',
        '................',
        '................',
        '....dDsSsDd.....',
      ],
      held: [
        '',
        '',
        '..............S.',
        '.............TWT',
        '............SWTS',
        '.............TWt',
        '............STWt',
        '.............Tt.',
        '.............T..',
        '.............t..',
        '............t...',
        '............t...',
      ],
      heldAt: 1,
    },
    side: {
      look: [
        '',
        '.......X........',
        '......xXx.......',
        '.....xX.........',
        '................',
        '................',
        '..........Y.....',
        '.....S..........',
        '....Sd1S........',
        '....d111S.......',
        '.....d11........',
        '................',
        '................',
        '....dDsSsDd.....',
      ],
      held: ['', '', '..............S', '.............TWT', '............SWTS', '.............TWt', '............STWt', '.............Tt', '.............T', '............t', '............t', '...........t'],
    },
    back: {
      look: [
        '................',
        '.........X......',
        '........xXx.....',
        '.......xXx......',
        '.......Xx.......',
        '................',
        '.............S..',
        '...........S1dS.',
        '...........111d.',
        '...........11d..',
        '................',
        '................',
        '................',
        '....dDsSsDd.....',
      ],
      held: ['', '', '.S', 'TWT', 'SWTS', 'tWT', 'tWTS', '.tT', '..T', '...t', '....t', '....t'],
    },
    attack: 'smash',
    portrait: {
      tint: [130, 40, 20], eyes: ['ff3010', 'ffc070'],
      look: [
        '..x.............',
        '...xX...........',
        '..X.xX..........',
        '.....X..........',
        '', '', '', '', '', '', '', '', '',
        'S.S.S.S.S.S.S.S.',
        '1111111111111111',
        '1111111111111111',
      ],
    },
  },
}
for (const [id, g] of Object.entries(CLAN)) g.id = id

const heldOf = (view, n) => (typeof view.held === 'function' ? view.held(n) : view.held)

/** Front idle frame `n`: the original's frame with this goblin's look and gear; gear rises with the arms in frame 1. */
async function front(g, n, withHeld = true) {
  const i = paint(await bareFront(n), g, g.front.look, { seed: n })
  if (withHeld) paint(i, g, heldOf(g.front, n), { dy: n === 1 ? -2 : 0, under: !!g.front.heldUnder })
  return i
}
/** Side view facing right, frame `n` of the loop, as the original's turn sheet moves (gear 1px up on frame 1, nod on frame 3). */
function side(g, n) {
  const body = paint(sideBody(), g, g.side.look)
  const i = n === 3 ? nod(body, 1, 5) : body
  return paint(i, g, heldOf(g.side, n), { dy: n === 1 ? -1 : 0 })
}
async function back(g, n) {
  const i = paint(backBody(await bareFront(n)), g, g.back.look)
  paint(i, g, heldOf(g.back, n), { dy: n === 1 ? -2 : 0 })
  return n === 3 ? nod(i, 1, 6) : i
}

// --- attack: rows down, left, right, up x (wind-up, strike, recover) -------------------------------------------------------------------
export const FX = {
  arcane: ['5220a0', 'b85cff', 'f6e0ff'],
  venom: ['1a6e22', '56e648', 'd8ffd0'],
  arrow: ['6b4420', 'c8a472', 'eef4ff'],
  spirit: ['167a4e', '58f0a0', 'e2fff0'],
  smash: ['6b5848', 'c8b8a4', 'fff4d8'],
  frost: ['1a4a8a', '4ac8ff', 'e0faff'],
  rage: ['7a1a10', 'e04a20', 'ffd0a0'],
  slash: ['5a5e68', 'b8c0cc', 'f4f8ff'],
  thrust: ['5a5e68', 'c8d0dc', 'ffffff'],
  dirt: ['4a3a28', '8a7050', 'd8c8a8'],
}
/** How each effect moves: a bolt flies to the target, `twin` crosses two arcs, `smash` swings from overhead and bursts on impact. */
const KIND = { arcane: 'bolt', spirit: 'bolt', frost: 'bolt', venom: 'twin', rage: 'twin', arrow: 'arrow', smash: 'smash', dirt: 'smash', slash: 'slash', thrust: 'thrust' }
export function attackSheet(g, bodies) {
  const put = (i, x, y, c) => { const [a, b] = [Math.round(x) + OX, Math.round(y) + OY]; if (a >= 0 && a < AW && b >= 0 && b < AH) i[b][a] = [...hex(c), 255] }
  const stamp = (i, src, dx, dy, pick = () => true) => src.forEach((r, y) => r.forEach((p, x) => { if (!p || !pick(x, y)) return; const [a, b] = [x + dx + OX, y + dy + OY]; if (a >= 0 && a < AW && b >= 0 && b < AH) i[b][a] = p }))
  const crouch = (i, src, dx) => { stamp(i, src, dx, 0, (_x, y) => y >= 14); stamp(i, src, dx, 1, (_x, y) => y < 14) }
  const line = (i, x0, y0, x1, y1, c) => { const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) put(i, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c) }
  const burst = (i, cx, cy, r, p) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d <= r) put(i, cx + x, cy + y, d < r * 0.4 ? p[2] : d < r * 0.75 ? p[1] : p[0]) } }
  const arc = (i, cx, cy, r, a0, a1, p) => { for (let k = 0; k <= 1; k += 0.01) { const a = ((a0 + (a1 - a0) * k) * Math.PI) / 180; for (let t = 0; t <= k * 2; t += 0.45) put(i, cx + Math.cos(a) * (r - t), cy + Math.sin(a) * (r - t), k > 0.6 ? p[2] : k > 0.3 ? p[1] : p[0]) } }
  const fx = g.fx ?? FX[g.attack], kind = g.kind ?? KIND[g.attack]
  // per direction: body, step (dx, dy), unit vector, arc span
  const DIRS = [
    [bodies.down, 0, 1, 0, 1, 15, 165],
    [bodies.left, -1, 0, -1, 0, 105, 255],
    [bodies.right, 1, 0, 1, 0, -75, 75],
    [bodies.up, 0, -1, 0, -1, 195, 345],
  ]
  return DIRS.map(([src, dx, dy, vx, vy, a0, a1]) => {
    const [reachX, reachY] = [vx * 10, vy > 0 ? 6 : vy < 0 ? -9 : 0]
    const f0 = blank(AW, AH), f1 = blank(AW, AH), f2 = blank(AW, AH)
    if (kind === 'smash') { stamp(f0, src, -dx * 2, -dy - 1); arc(f0, 8 - vx * 3, 4, 5, 200, 320, fx) } else stamp(f0, src, -dx * 2, -dy)
    if (kind === 'bolt') burst(f0, 8 + vx * 4, 4 + vy * 3, 2, fx)
    if (kind === 'arrow') line(f0, 8 - vx * 2, 8 - vy * 2, 8 + vx * 4, 8 + vy * 4, fx[1])
    if (dy === 0) crouch(f1, src, dx * 2); else stamp(f1, src, dx * 2, dy)
    if (kind === 'bolt') {
      line(f1, 8 + vx * 2, 8 + (vy > 0 ? 1 : vy * 2), 8 + reachX, 8 + reachY, fx[1]); burst(f1, 8 + reachX, 8 + reachY, 3.6, fx)
    } else if (kind === 'twin') {
      arc(f1, 8 + vx * 2, 7 + (vy > 0 ? 1 : vy * 2), 9, a0, a1, fx); arc(f1, 8 + vx * 3, 8 + (vy > 0 ? 1 : vy * 3), 6.5, a1, a0, fx)
    } else if (kind === 'arrow') {
      const [sx, sy, ex, ey] = [8 + vx * 2, 8 + (vy > 0 ? 1 : vy * 2), 8 + vx * 12, 8 + (vy > 0 ? 7 : vy * 11)]
      line(f1, sx, sy, ex, ey, fx[1]); put(f1, ex, ey, fx[2]); put(f1, ex - vx, ey - vy, fx[2]); put(f1, sx, sy, 'e04830')
    } else if (kind === 'slash') {
      arc(f1, 8 + vx * 2, 7 + (vy > 0 ? 1 : vy * 2), 9.5, a0 - 15, a1 + 15, fx)
    } else if (kind === 'thrust') {
      const [sx, sy, ex, ey] = [8 + vx * 4, 8 + (vy > 0 ? 2 : vy * 3), 8 + vx * 13, 8 + (vy > 0 ? 7 : vy * 12)]
      line(f1, sx, sy, ex, ey, fx[1]); line(f1, sx + vy, sy + vx, ex - vx * 2 + vy, ey - vy * 2 + vx, fx[0]); burst(f1, ex, ey, 1.6, fx)
    } else {
      arc(f1, 8 + vx * 2, 7 + (vy > 0 ? 1 : vy * 2), 9.5, a0 - 15, a1 + 15, fx); burst(f1, 8 + vx * 9, 8 + (vy > 0 ? 5 : vy * 8), 3, fx)
    }
    stamp(f2, src, dx, dy)
    if (kind === 'bolt') burst(f2, 8 + reachX, 8 + reachY, 2, fx)
    else if (kind === 'twin' || kind === 'smash' || kind === 'slash') arc(f2, 8 + vx * 2, 7 + (vy > 0 ? 1 : vy * 2), 9, (a0 + a1) / 2, a1, [fx[0], fx[0], fx[1]])
    else if (kind === 'thrust') line(f2, 8 + vx * 5, 8 + (vy > 0 ? 3 : vy * 4), 8 + vx * 9, 8 + (vy > 0 ? 6 : vy * 8), fx[0])
    else line(f2, 8 + vx * 6, 8 + (vy > 0 ? 4 : vy * 6), 8 + vx * 13, 8 + (vy > 0 ? 7 : vy * 12), fx[2])
    return [f0, f1, f2]
  })
}

// --- death: like the original, the goblin drops its gear and melts into a bubbling green puddle ----------------------------------------
const OOZE = ['0c8a14', '18c818', '5cf048']
async function death(g) {
  const body = await front(g, 0, false), gear = paint(blank(), g, heldOf(g.front, 0))
  const both = (gearDy) => { const i = copy(body); gear.forEach((r, y) => r.forEach((p, x) => { if (p && y + gearDy < N && !i[y + gearDy]?.[x]) i[y + gearDy][x] = p })); return i }
  const melt = (src, k, f) => {
    const i = blank()
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const p = src[y][x]; if (!p) continue
      const ny = Math.round(15 - (15 - y) * (1 - k)), nx = Math.round(7.5 + (x - 7.5) * (1 + k * 0.25))
      if (nx < 0 || nx >= N) continue
      const goo = noise(x, y, g.seed + f) < k * (0.2 + (y / 15) * 1.1)
      i[ny][nx] = goo ? [...hex(OOZE[Math.floor(noise(y, x, f) * 3)]), 255] : p
    }
    const w = Math.round(2 + k * 12)
    for (let x = Math.max(0, 8 - w); x < Math.min(N, 8 + w); x++) if (!i[15][x] && noise(x, 15, f) < 0.75) i[15][x] = [...hex(OOZE[x % 2]), 255]
    return i
  }
  return [both(0), both(2), melt(both(3), 0.1, 2), melt(both(3), 0.24, 3), melt(both(3), 0.38, 4), melt(both(3), 0.5, 5)]
}

// --- portrait: the original's 16x16 face, regraded and overpainted -------------------------------------------------------------------
async function portrait(g) {
  const { data } = await sharp(`${ROOT}public/assets/monsters/portraits/Goblin.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const P = g.portrait, img = blank()
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 3, p = [data[i], data[i + 1], data[i + 2]]
    const isEye = p[0] > 0x80 && p[0] > p[1] * 2.2 && p[2] < 0x40
    const shadow = 1 - Math.min(1, lum(p) / 140)
    const graded = isEye ? hex(P.eyes[p[0] > 0xc0 ? 1 : 0]) : p.map((v, c) => Math.round(v + (P.tint[c] - v) * 0.28 * shadow))
    img[y][x] = [...graded, 255]
  }
  paint(img, g, P.look)
  const buf = Buffer.alloc(N * N * 3)
  img.forEach((r, y) => r.forEach((p, x) => buf.set(p.slice(0, 3), (y * N + x) * 3)))
  return sharp(buf, { raw: { width: N, height: N, channels: 3 } }).png()
}

// --- output -------------------------------------------------------------------------------------------------------------------------
export const toRaw = (img) => { const [h, w] = [img.length, img[0].length], b = Buffer.alloc(w * h * 4); img.forEach((r, y) => r.forEach((p, x) => p && b.set(p, (y * w + x) * 4))); return b }
export const toPng = (img) => sharp(toRaw(img), { raw: { width: img[0].length, height: img.length, channels: 4 } }).png().toBuffer()
export const gif = (frames, delay, loop) => sharp(Buffer.concat(frames.map(toRaw)), { raw: { width: N, height: N * frames.length, channels: 4, pageHeight: N } })
  .gif({ delay, loop, dither: 0, keepDuplicateFrames: true, effort: 10, interFrameMaxError: 0, interPaletteMaxError: 0 })
export const sheet = (rows, w, h) => { const out = blank(w * rows[0].length, h * rows.length); rows.forEach((fs, r) => fs.forEach((f, c) => f.forEach((row, y) => row.forEach((p, x) => { if (p) out[r * h + y][c * w + x] = p })))); return out }

export async function build(id) {
  const g = CLAN[id], dir = join(ROOT, 'public/assets/monsters')
  const idle = await Promise.all([0, 1, 2, 3, 4].map((n) => front(g, n)))
  const right = [0, 1, 2, 3, 4].map((n) => side(g, n)), up = await Promise.all([0, 1, 2, 3, 4].map((n) => back(g, n)))
  const left = right.map(mirror)
  const atk = attackSheet(g, { down: idle[0], left: left[0], right: right[0], up: up[0] })
  const dead = await death(g)
  await gif(idle, IDLE_DELAYS, 0).toFile(join(dir, `${id}.gif`))
  await sharp(await toPng(sheet([left, right, up], N, N))).toFile(join(dir, `${id}_turn.png`))
  await sharp(await toPng(sheet(atk, AW, AH))).toFile(join(dir, `${id}_attack.png`))
  await gif(dead, DEATH_DELAYS, 1).toFile(join(dir, `${id}_death.gif`))
  await (await portrait(g)).toFile(join(dir, `portraits/${id}.png`))
  return { idle, left, right, up, atk, dead }
}

if (isMain(import.meta.url)) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CLAN)
  const rowsOut = []
  for (const id of ids) {
    const r = await build(id)
    rowsOut.push([...r.idle, null, r.left[0], r.right[0], r.up[0], null, ...r.dead])
    console.log(`${id}: idle + turn + attack + death + portrait`)
  }
  // preview: idle frames | left right up | death, on a floor-ish background, 8x
  const W = 17, layers = []
  for (const [r, cells] of rowsOut.entries()) for (const [c, img] of cells.entries()) if (img) layers.push({ input: await toPng(img), left: c * W, top: r * W })
  const base = await sharp({ create: { width: 17 * W, height: rowsOut.length * W, channels: 4, background: '#3a3a48' } }).composite(layers).png().toBuffer()
  await sharp(base).resize(17 * W * 6, rowsOut.length * W * 6, { kernel: 'nearest' }).toFile(`${OUT}goblin_clan.png`)
  console.log(`${OUT}goblin_clan.png`)
}
