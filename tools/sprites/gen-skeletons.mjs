// The skeleton host: Skeleton, Archer, Mage, Knight, Berserker, Lancer and Gravedigger. One bone body drawn in the goblins' proportions
// (big skull, dark outline, 16x16), with each class's gear painted over it the way gen-goblin-clan.mjs dresses the goblins.
// For each: <Image>.gif (5-frame idle), <Image>_turn.png, <Image>_attack.png, <Image>_death.gif and portraits/<Image>.png (16x16).
//   node tools/sprites/gen-skeletons.mjs     then `npm run assets`
import { join } from 'node:path'
import { isMain, OUT, ROOT, sharp } from './env.mjs'
import { attackSheet, blank, copy, gif, hex, IDLE_DELAYS, mirror, N, noise, paint, sheet, toPng } from './gen-goblin-clan.mjs'
import { shade } from './shade.mjs'

const DEATH_DELAYS = [200, 200, 100, 100, 100, 100]
/** Bone, darkest to brightest, and the empty sockets. `R` (eyes) comes from each class. */
const BONE = { a: '17130f', b: '3a3329', c: '5f5646', d: '8c8169', e: 'b6ab8f', f: 'd9d1b7', g: 'f3edd9', k: '0b0908' }

const FRONT = [
  '.....aaaaaa.....',
  '....adeeffea....',
  '...adeeffgfea...',
  '...acdeffgfea...',
  '...akkdeedkka...',
  '...akRcddcRka...',
  '...acdckkcdca...',
  '....acdeedca....',
  '....afafafaa....',
  '..aacddeedccaa..',
  '..ad.aeeeea.da..',
  '..ad.abddba.da..',
  '..ae.aeeeea.ea..',
  '..af..adda..fa..',
  '.....adaada.....',
  '.....ad..da.....',
]
const SIDE = [
  '....aaaaaa......',
  '...adeeffea.....',
  '..adeeffggea....',
  '..acdeeffgfea...',
  '..acddeedkkea...',
  '..acdddedkRca...',
  '..abcddeeckkda..',
  '...abcdeedeeea..',
  '....abcafafaa...',
  '.....aacddaa....',
  '.....adeeeda....',
  '.....abdddba....',
  '.....adeeeda....',
  '......adfda.....',
  '......adada.....',
  '.....ada.ada....',
]
const BACK = [
  '.....aaaaaa.....',
  '....adeeffea....',
  '...adeeffgfea...',
  '...acdeffgfea...',
  '...acdeeffeda...',
  '...acddeeddca...',
  '...abcddddcba...',
  '....abccccba....',
  '.....abddba.....',
  '..aacddeedccaa..',
  '..ad.adeeda.da..',
  '..ad.abddba.da..',
  '..ae.adeeda.ea..',
  '..af..adda..fa..',
  '.....adaada.....',
  '.....ad..da.....',
]
for (const [name, g] of Object.entries({ FRONT, SIDE, BACK })) g.forEach((r, y) => { if (r.length !== N) throw new Error(`${name} row ${y}: ${r.length}`) })

// Shared pieces of gear, front view unless said otherwise.
const HOOD = [
  '....11111111....',
  '...1111111111...',
  '..111111111111..',
  '..11bccddccb11..',
  '..11........11..',
  '..11........11..',
  '..11........11..',
  '..111......111..',
  '...11......11...',
]
const HOOD_SIDE = [
  '...1111111......',
  '..111111111.....',
  '.111111111111...',
  '.1111111bcc11...',
  '.111111.........',
  '.111111.........',
  '.111111.........',
  '.11111..........',
  '..1111..........',
]
const HOOD_BACK = [
  '....11111111....',
  '...1111111111...',
  '..111111111111..',
  '..111111111111..',
  '..111111111111..',
  '..111111111111..',
  '..111111111111..',
  '...1111111111...',
  '....11111111....',
]
/** A hand-held sword: blade from `top` to the guard at row `guard`, at column `x`. */
const sword = (x, top, guard) => {
  const rows = Array(guard + 4).fill('')
  const at = (s, dx = 0) => '.'.repeat(x + dx) + s
  rows[top] = at('l')
  for (let y = top + 1; y < guard; y++) rows[y] = at('Ss')
  rows[guard] = at('yyy', -1); rows[guard + 1] = at('t'); rows[guard + 2] = at('t'); rows[guard + 3] = at('y')
  return rows
}
const join2 = (...layers) => Array.from({ length: Math.max(...layers.map((l) => l.length)) }, (_, y) =>
  [...Array(N)].map((_, x) => layers.map((l) => l[y]?.[x]).find((c) => c && c !== '.') ?? '.').join(''))

/**
 * Each skeleton: eye colours (`R` and the brighter `Y` of the glow), its own `colors`, `ramps` shaded by the bone below, and per view
 * a `look` (headgear, clothes), `held` gear (over the body, raised with the arms in frame 1) and `behind` gear (only where the body
 * isn't). `held` may be a function of the frame. The back view defaults to the front's gear mirrored.
 */
const HOST = {
  /** Skeleton: the rank and file. A notched sword, a round wooden shield with an iron boss and a rag of red loincloth. */
  Skeleton: {
    seed: 61, eyes: ['d8341c', 'ffb070'],
    colors: { l: 'f4f8ff', S: 'b4bcc8', s: '6a707c', y: '9a7a34', t: '4a2e14', i: '3c4048', I: '9aa0aa', w: '5a3a1a', W: '7e5428', x: '5a1810', X: '8a2a1c' },
    front: {
      look: [...Array(13).fill(''), '......tttt......', '.....xXxxXx.....', '.....x....x.....'],
      held: join2(sword(13, 3, 11), ['', '', '', '', '', '', '', '', '', '.iii', 'iwWwi', 'iWIWi', 'iwWwi', '.iii']),
    },
    side: {
      look: [...Array(13).fill(''), '......ttttt.....', '......xXxXx.....'],
      held: ['', '', '', '', '', '', '', '', '', '.....iii', '....iwWwi', '....iWIWi', '....iwWwi', '.....iii'],
      behind: sword(13, 2, 10),
    },
    back: { look: [...Array(13).fill(''), '......tttt......', '.....xXxxXx.....'] },
    attack: 'slash',
    portrait: { bg: '1c1416', tint: [70, 30, 24], look: ['', '..........k.....', '.........kk.....', '..........k.....'] },
  },

  /** Skeleton Archer: a ragged green hood, a quiver strap, a quiver of red-fletched arrows and a longbow. */
  SkeletonArcher: {
    seed: 62, eyes: ['e89018', 'fff0a0'],
    colors: { h: '18241a', H: '28402a', j: '3e5e36', J: '587c46', u: '3e240e', U: '6a4220', T: '8a5a28', t: '5a3a18', l: 'e8e2cc', Z: 'b83020' },
    ramps: { '1': ['h', 'H', 'j', 'J'] },
    front: {
      look: [...HOOD, '..111......111..', '.........U......', '........U.......', '.......U........', '......U.........'],
      held: ['', '', '', '', '', '', '..T', '.Tt', '.T.l', 'T..l', 'T..l', 'T..l', '.T.l', '.Tt', '..T'],
      behind: ['', '............lZ..', '............ZlZ.', '.............uU.'],
    },
    side: {
      look: [...HOOD_SIDE, '...11111........', '.....U..........', '......U.........', '.......U........'],
      held: ['', '', '', '', '', '', '............T', '............tT', '...........l.T', '...........l..T', '...........l..T', '...........l.T', '............tT', '............T'],
      behind: ['', '.lZ', 'ZlZ', '.uU', '..uU', '...uU', '....uU'],
    },
    back: {
      look: [...HOOD_BACK, '..111......111..'],
      held: ['', '..Z.l.Z', '..lZlZl', '...UuU', '....UuU', '.....UuU', '......UuU', '.......UuU', '........Uu', '', '', '', '', '', ''],
      behind: ['', '', '', '', '', '', '.............T', '.............tT', '............l.T', '............l..T', '............l..T', '............l.T', '.............tT', '.............T'],
    },
    attack: 'arrow',
    portrait: {
      bg: '141c14', tint: [30, 60, 30],
      look: ['1111111111111111', '1111111111111111', '11bccddddddccb11', '11.............1', '11.............1', '1..............1', '1..............1', '1..............1'],
    },
  },

  /** Skeleton Mage: a deep blue hooded robe with a silver seam, a staff crowned by soulfire and a wisp of it in the other hand. */
  SkeletonMage: {
    seed: 63, eyes: ['3ad0ff', 'd8faff'],
    colors: { n: '10122a', N: '1c264c', m: '2a3c74', M: '3c569c', s: '7a8496', S: 'c8d0e0', w: '3e2a16', W: '6a4a26', o: '2a9ad0', O: 'd0f8ff' },
    ramps: { '1': ['n', 'N', 'm', 'M'] },
    front: {
      look: [...HOOD, '..111111111111..', '..11111S111111..', '..11111S111111..', '..11111S111111..', '..f1111S11111f..', '...1111S11111...', '...111sSs1111...'],
      held: (n) => ['..............' + (n === 2 || n === 3 ? 'O' : 'o'), '.............oOo', '..............o', '..............w', '..............W', '..............w', '..............W', '..............w', '..............W', '..............w',
        (n % 2 ? 'O.' : 'o.') + '............W', (n % 2 ? 'oO' : 'Oo') + '............w', (n % 2 ? 'O.' : 'o.') + '...........fW', '..............w', '..............W', '..............w'],
    },
    side: {
      look: [...HOOD_SIDE, '...111111111....', '....11111111....', '....11111111....', '....11111111....', '....11111111....', '....11111111....', '....1111111.....'],
      held: (n) => ['.............' + (n === 2 || n === 3 ? 'O' : 'o'), '............oOo', '.............o', '.............w', '.............W', '.............w', '.............W', '.............w', '.............W',
        '.............w', '............fW', '.............w', '.............W', '.............w', '.............W', '.............w'],
    },
    back: { look: [...HOOD_BACK, '..111111111111..', '..1111111N1111..', '..111111N11111..', '..11111N111111..', '..f1111111111f..', '...1111111111...', '...1111111111...'] },
    attack: 'frost',
    portrait: {
      bg: '0e1222', tint: [24, 40, 110],
      look: ['1111111111111111', '1111111111111111', '1111111111111111', '111............1', '11.............1', '11..............', '11..............', '11..............', '11..............', '1...............'],
    },
  },

  /** Skeleton Knight: a barbute with cheek guards and nasal, breastplate and crimson tabard with a gold cross, kite shield and longsword. */
  SkeletonKnight: {
    seed: 64, eyes: ['e02414', 'ff9a70'],
    colors: { h: '1e2026', H: '3a3e48', i: '646a78', I: '9aa2b2', x: '4a1014', X: '8a1e24', y: 'c8a040', l: 'f4f8ff', S: 'b4bcc8', s: '6a707c', t: '3a2410' },
    ramps: { '1': ['h', 'H', 'i', 'I'] },
    front: {
      look: [
        '....11111111....', '...1111111111...', '..111111111111..', '..111111111111..', '..11...II...11..', '..11...ii...11..', '..11........11..', '...1........1...', '',
        '..111111111111..', '..11.XXyyXX.11..', '..11.XyyyyX.11..', '..11.XXyyXX.11..', '..1I..XyyX..I1..', '.....XXXXXX.....', '.....11..11.....',
      ],
      held: join2(sword(13, 0, 10), ['', '', '', '', '', '', '', '', 'iiiii', 'iXyXi', 'iyyyi', 'iXyXi', '.iXi', '.iXi', '..i']),
    },
    side: {
      look: [
        '...11111111.....', '..1111111111....', '.111111111111...', '.1111111111111..', '.11111...II.....', '.1111...........', '.111............', '..1.............', '',
        '....11111111....', '.....1XXyX1.....', '.....1XyyX1.....', '.....1XXyX1.....', '......XyyX......', '......XXXX......', '.....11..11.....',
      ],
      held: ['', '', '', '', '', '', '', '', '....iiiii', '....iXyXi', '....iyyyi', '....iXyXi', '.....iXi', '.....iXi', '......i'],
      behind: sword(13, 0, 9),
    },
    back: {
      look: [
        '....11111111....', '...1111111111...', '..111111111111..', '..111111111111..', '..111111111111..', '..111111111111..', '...1111111111...', '....11111111....', '',
        '..111111111111..', '..11.XXXXXX.11..', '..11.XXXXXX.11..', '..11.XXXXXX.11..', '..1I..XXXX..I1..', '.....XXXXXX.....', '.....11..11.....',
      ],
    },
    attack: 'slash',
    portrait: {
      bg: '16141a', tint: [60, 60, 80],
      look: ['1111111111111111', '1111111111111111', '1111111111111111', '1111111111111111', '1111111111111111', '111....II....111', '111....II....111', '111....II....111', '11.....II.....11', '11.............11', '11.............11', '11............11', '1..............1'],
    },
  },

  /** Skeleton Berserker: a horned iron cap, red war paint under the eyes, a fur mantle and loincloth, and a hand axe in each fist. */
  SkeletonBerserker: {
    seed: 65, eyes: ['ff6a14', 'ffd890'],
    colors: { h: '22242a', H: '42464e', i: '6e7480', o: '8a7c5c', O: 'd6caa6', u: '3a2414', U: '5e3c22', V: '86603a', x: 'a82018', s: '7a808c', S: 'd0d6e0', t: '5a3a18' },
    ramps: { '1': ['h', 'H', 'i'], '2': ['u', 'U', 'V'] },
    front: {
      look: [
        '.O..11111111..O.', '.Oo.11111111.oO.', '..oo11111111oo..', '...1111111111...', '', '', '.....x....x.....', '.....x....x.....', '',
        '..222222222222..', '..22........22..', '', '', '', '.....222222.....', '.....2....2.....',
      ],
      held: ['', '', '', '', '', '.S............S.', 'SSt..........tSS', 'sSt..........tSs', '.St..........tS.', '..t..........t..', '..t..........t..', '..t..........t..', '..t..........t..', '..t..........t..'],
    },
    side: {
      look: [
        '..........O.....', '...11111111O....', '.o11111111111...', 'oo11111111111...', '', '', '...........x....', '', '',
        '....22222222....', '....2......2....', '', '', '', '......22222.....', '......2...2.....',
      ],
      held: ['', '', '', '', '', '..............S', '.............tSS', '.............tSs', '.............tS', '.............t', '.............t', '.............t', '............ft'],
      behind: ['', '', '', '', '.S', 'SSt', 'sSt', '.St', '..t', '..t', '..t', '..t'],
    },
    back: {
      look: ['.O..11111111..O.', '.Oo.11111111.oO.', '..oo11111111oo..', '...1111111111...', '', '', '', '', '', '..222222222222..', '..222222222222..', '...2222222222...', '', '', '.....222222.....'],
    },
    attack: 'rage',
    portrait: {
      bg: '1e1210', tint: [110, 40, 20],
      look: ['O..............O', 'Oo.111111111..oO', '.oo11111111111o.', '..1111111111111.', '', '', '', '', '..xx.......xx...', '..xx.......xx...', '...x........x...'],
    },
  },

  /** Skeleton Lancer: a wide-brimmed kettle hat, a red sash, a spear flying a red pennant and a small iron buckler. */
  SkeletonLancer: {
    seed: 66, eyes: ['d8341c', 'ffb070'],
    colors: { h: '24262c', H: '444852', i: '6e7480', I: 'a4acba', x: '6a1612', X: 'b02a20', s: '7a808c', S: 'd0d6e0', t: '5a3a18' },
    ramps: { '1': ['h', 'H', 'i', 'I'] },
    front: {
      look: ['.....111111.....', '....11111111....', '.11111111111111.', '...abccddccba...', '', '', '', '', '', '....X...........', '......X.........', '.......Xx.......', '.........X......', '..........X.....'],
      held: ['..............S', '.............sSs', '............XXt', '...........XXxt', '............x.t', '..............t', '..............t', '..............t', '..............t', '..............t',
        '.HH...........t', 'HIH...........t', '.HH..........ft', '..............t', '..............t', '..............t'],
    },
    side: {
      look: ['....111111......', '...11111111.....', '111111111111111.', '..........cb....', '', '', '', '', '', '.....X..........', '......X.........', '.......X........'],
      held: ['.............S', '............sSs', '...........XXt', '..........XXxt', '...........x.t', '.............t', '.............t', '.............t', '.............t', '.............t',
        '............ft', '.............t', '.............t', '.............t', '.............t', '.............t'],
    },
    back: { look: ['.....111111.....', '....11111111....', '.11111111111111.', '', '', '', '', '', '', '...........X....', '.........X......', '.......xX.......', '......X.........', '.....X..........'] },
    attack: 'thrust',
    portrait: {
      bg: '18161a', tint: [70, 50, 40],
      look: ['1111111111111111', '1111111111111111', '1111111111111111', '1111111111111111', '..bccddddddccb..'],
    },
  },

  /** Skeleton Gravedigger: a battered wide hat with a red band, a ragged vest, a rusty shovel and a lantern with a sickly flame. */
  SkeletonGravedigger: {
    seed: 67, eyes: ['a8f030', 'f0ffc0'],
    colors: { u: '2e1e10', U: '4e341c', V: '725030', x: '6a2a18', m: '2a2a2e', L: 'ffd24a', l: 'c8801c', t: '5a3a18', T: '7e5428', s: '6e5a4a', S: 'a89280' },
    ramps: { '1': ['u', 'U', 'V'], '2': ['u', 'U'] },
    front: {
      look: [
        '.....111111.....', '....11111111....', '....1xxxxxx1....', '.11111111111111.', '...akkcddckka...', '', '', '', '',
        '..222222222222..', '..22.22..22.22..', '..22.22..22.22..', '..22.22..22.22..', '..2..........2..', '.....222222.....',
      ],
      held: (n) => ['', '', '............TTT', '.............t', '.............t', '.............t', '.............t', '.............t', '.............t', '.............t',
        '.m...........t', 'm' + (n % 2 ? 'l' : 'L') + 'm..........t', 'm' + (n === 3 ? 'l' : 'L') + 'm.........sSs', 'mmm.........sSs', '............sss', '.............s'],
    },
    side: {
      look: ['....111111......', '....1xxxxx1.....', '....111111......', '111111111111111.', '', '', '', '', '', '....22222222....', '....2.22..2.....', '....2.22..2.....', '.....2222.......', '', '......22222.....'],
      held: ['', '', '............TTT', '.............t', '.............t', '.............t', '.............t', '.............t', '.............t', '.............t', '............ft', '.............t', '............sSs', '............sSs', '............sss', '.............s'],
      behind: (n) => ['', '', '', '', '', '', '', '', '', '', '', '...m', '..m' + (n % 2 ? 'l' : 'L') + 'm', '..m' + (n === 3 ? 'l' : 'L') + 'm', '..mmm'],
    },
    back: { look: ['.....111111.....', '....11111111....', '....1xxxxxx1....', '.11111111111111.', '', '', '', '', '', '..222222222222..', '..222222222222..', '..222222222222..', '..222222222222..', '..2..........2..', '.....222222.....'] },
    attack: 'dirt',
    portrait: {
      bg: '141810', tint: [60, 80, 30],
      look: ['1111111111111111', '1111111111111111', 'xxxxxxxxxxxxxxxx', '1111111111111111', '..bccddddddccb..'],
    },
  },
}
for (const [id, g] of Object.entries(HOST)) {
  g.id = id; g.base = BONE
  for (const c of Object.keys(g.colors)) if (c in BONE) throw new Error(`${id}: "${c}" is a bone colour`)
}

const of = (v, n) => (typeof v === 'function' ? v(n) : v) ?? []
const eyed = (g, hot, dead) => ({ ...g, colors: { ...g.colors, R: dead ? BONE.k : g.eyes[hot ? 1 : 0] } })
/** The skeleton's arms (outer columns of the torso) 1px up: the arms-up idle frame. */
const raiseArms = (img) => img.map((r, y) => r.map((p, x) => ((x <= 3 || x >= 12) && y >= 9 && y <= 13 ? img[y + 1]?.[x] ?? null : p)))
/** Jaw dropped by one row: the chattering idle frame. */
const chatter = (img, x0, x1) => { const i = copy(img); for (let x = x0; x <= x1; x++) if (img[8][x]) { i[9][x] = img[8][x]; i[8][x] = [...hex(BONE.k), 255] } return i }

function view(g, n, which, { gear = true, dead = false } = {}) {
  const v = g[which], base = { front: FRONT, side: SIDE, back: BACK }[which]
  const e = eyed(g, n === 2 || n === 3, dead)
  let i = paint(blank(), e, base, { seed: n })
  if (n === 1 && which !== 'side') i = raiseArms(i)
  if (n === 3 && which !== 'back') i = which === 'side' ? chatter(i, 7, 11) : chatter(i, 5, 10)
  paint(i, e, v.look ?? [], { seed: n })
  if (!gear) return i
  const dy = n === 1 ? -1 : 0
  const held = which === 'back' && !v.held ? mirror(of(g.front.held, n).map((r) => r.padEnd(N, '.'))).map((r) => r.join('')) : of(v.held, n)
  const behind = which === 'back' && !v.behind ? mirror(of(g.front.behind, n).map((r) => r.padEnd(N, '.'))).map((r) => r.join('')) : of(v.behind, n)
  paint(i, e, behind, { dy, under: true })
  paint(i, e, held, { dy })
  return i
}

// --- death: the bones give way; the skull drops beside the heap and its eyes go out -----------------------------------------------------
function death(g) {
  const lit = view(g, 0, 'front', { gear: false }), out = view(g, 0, 'front', { gear: false, dead: true })
  const gear = paint(blank(), eyed(g), [...of(g.front.held, 0)].map((r) => r ?? ''))
  const flash = view(g, 2, 'front')
  const heap = (src, k, skullDx, skullDrop, f) => {
    const i = blank()
    gear.forEach((r, y) => r.forEach((p, x) => { const ny = Math.min(15, y + Math.round(k * 10)); if (p && noise(x, y, f) > k * 0.6) i[ny][x] = p }))
    for (let y = 9; y < N; y++) for (let x = 0; x < N; x++) {
      const p = src[y][x]; if (!p) continue
      const ny = Math.round(15 - (15 - y) * (1 - k)), nx = Math.round(7.5 + (x - 7.5) * (1 + k * 0.6) + (noise(x, y, g.seed) - 0.5) * k * 3)
      if (nx >= 0 && nx < N) i[ny][nx] = p
    }
    for (let y = 0; y <= 8; y++) for (let x = 0; x < N; x++) {
      const p = src[y][x], ny = y + skullDrop, nx = x + skullDx
      if (p && ny < N && nx >= 0 && nx < N) i[ny][nx] = p
    }
    return i
  }
  return [view(g, 0, 'front'), flash, heap(lit, 0.25, 1, 2, 2), heap(lit, 0.5, 2, 5, 3), heap(lit, 0.7, 3, 7, 4), heap(out, 0.72, 3, 7, 5)]
}

// --- portrait: a close-up skull, painted with grain like the originals, then each class's gear ------------------------------------------
const FACE = [
  '~abcddeeeeddcba~',
  'abcdeeffffeedcba',
  'bcdeeffggffeedcb',
  'bcdeffggggffedcb',
  'bcdeeffgffeeddcb',
  'bckkkkdeedkkkkcb',
  'bkkkkkcddckkkkkb',
  'bkkRYkcddckYRkkb',
  'bckkkkcddckkkkcb',
  'abcddcdkkdcddcba',
  '~abcdddkkdddcba~',
  '~abcddeddeddcba~',
  '~abfafafafafaba~',
  '~abafafafafafba~',
  '~~abcdcdcdcdba~~',
  '~~~abbbbbbbba~~~',
]
async function portrait(g) {
  const P = g.portrait, e = { ...eyed(g), colors: { ...g.colors, R: g.eyes[0], Y: g.eyes[1] } }, bg = hex(P.bg)
  const img = blank()
  FACE.forEach((row, y) => [...row].forEach((ch, x) => {
    const base = ch === '~' ? bg : hex(e.colors[ch] ?? BONE[ch])
    const grain = 0.86 + noise(x, y, g.seed + 7) * 0.28, shadow = ch === '~' || 'abck'.includes(ch) ? 0.35 : 0.12
    img[y][x] = [...base.map((v, c) => Math.max(0, Math.min(255, Math.round((v + (P.tint[c] - v) * shadow) * grain)))), 255]
  }))
  paint(img, { ...e, seed: g.seed + 3 }, P.look)
  const buf = Buffer.alloc(N * N * 3)
  img.forEach((r, y) => r.forEach((p, x) => buf.set(p.slice(0, 3), (y * N + x) * 3)))
  return sharp(buf, { raw: { width: N, height: N, channels: 3 } }).png()
}

export async function build(id) {
  const g = HOST[id], dir = join(ROOT, 'public/assets/monsters'), F = [0, 1, 2, 3, 4]
  const right0 = F.map((n) => view(g, n, 'side'))
  const idle = F.map((n) => shade(view(g, n, 'front'))), right = right0.map(shade), up = F.map((n) => shade(view(g, n, 'back')))
  const left = right0.map((i) => shade(mirror(i)))
  const atk = attackSheet(g, { down: idle[0], left: left[0], right: right[0], up: up[0] })
  const dead = death(g).map(shade)
  await gif(idle, IDLE_DELAYS, 0).toFile(join(dir, `${id}.gif`))
  await sharp(await toPng(sheet([left, right, up], N, N))).toFile(join(dir, `${id}_turn.png`))
  await sharp(await toPng(sheet(atk, 32, 24))).toFile(join(dir, `${id}_attack.png`))
  await gif(dead, DEATH_DELAYS, 1).toFile(join(dir, `${id}_death.gif`))
  await (await portrait(g)).toFile(join(dir, `portraits/${id}.png`))
  return { idle, left, right, up, dead }
}

if (isMain(import.meta.url)) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(HOST)
  const rows = []
  for (const id of ids) {
    const r = await build(id)
    rows.push([...r.idle, null, r.left[0], r.right[0], r.up[0], null, ...r.dead])
    console.log(`${id}: idle + turn + attack + death + portrait`)
  }
  const W = 17, layers = []
  for (const [r, cells] of rows.entries()) for (const [c, img] of cells.entries()) if (img) layers.push({ input: await toPng(img), left: c * W, top: r * W })
  const base = await sharp({ create: { width: 17 * W, height: rows.length * W, channels: 4, background: '#3a3a48' } }).composite(layers).png().toBuffer()
  await sharp(base).resize(17 * W * 6, rows.length * W * 6, { kernel: 'nearest' }).toFile(`${OUT}skeletons.png`)
  console.log(`${OUT}skeletons.png`)
}
