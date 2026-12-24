// The swamp set (16x16, drawn like the goblins and skeletons, with the skeletons' light pass from shade.mjs).
// Writes <Image>.gif, <Image>_turn.png, <Image>_attack.png, <Image>_death.gif and portraits/<Image>.png.
// With --v1 it writes the first version instead, without the light pass, as <Image>V1*: unused, kept to compare in the bestiary.
//   node tools/sprites/gen-swamp.mjs [--v1] [Image...]     then `npm run assets`
import { join } from 'node:path'
import { isMain, ROOT, sharp } from './env.mjs'
import { attackSheet, blank, copy, gif, hex, IDLE_DELAYS, mirror, N, noise, paint, sheet, toPng } from './gen-goblin-clan.mjs'
import { shade } from './shade.mjs'

const DEATH_DELAYS = [140, 110, 100, 100, 120, 220]

/** Rows y0..y1 moved by (dx, dy); what they leave behind is filled from the rows below, so feet stay planted. */
function shift(img, y0, y1, dx, dy) {
  const i = copy(img)
  for (let y = y0; y <= y1; y++) for (let x = 0; x < N; x++) i[y][x] = null
  for (let y = y0; y <= y1; y++) for (let x = 0; x < N; x++) {
    const p = img[y][x], [nx, ny] = [x + dx, y + dy]
    if (p && nx >= 0 && nx < N && ny >= 0 && ny < N) i[ny][nx] = p
  }
  if (dy < 0) for (let x = 0; x < N; x++) if (!i[y1][x] && img[y1][x]) i[y1][x] = img[y1][x]
  return i
}
/** Squash (k < 0) or stretch (k > 0) a blob standing on the floor: its top moves |k| rows, the bottom stays, the middle widens. */
function squash(img, k) {
  if (!k) return img
  const i = blank(), top = img.findIndex((r) => r.some(Boolean)), span = 15 - top
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = Math.max(0, (15 - y) / (span + k)), sy = Math.round(y + k * t), sx = Math.round(7.5 + (x - 7.5) / (1 - k * 0.08 * t))
    if (sy >= top && sy < N && sx >= 0 && sx < N) i[y][x] = img[sy][sx]
  }
  return i
}

/** How a body idles, frame by frame: `view` is 'front' | 'side' | 'back'. */
const IDLE = {
  /** Reptiles: the upper body rises on the in-breath (frame 1) and settles low (frame 3). */
  breathe: (g) => (img, n) => (n === 1 ? shift(img, 0, g.chest ?? 9, 0, -1) : n === 3 ? shift(img, 0, g.chest ?? 9, 0, 0) : img),
  /** Slimes: stretch, settle, squash. */
  wobble: () => (img, n) => squash(img, [0, 1, 0, -1, 0][n]),
  /** Snakes: the raised head and neck sway over the coils. */
  sway: (g) => (img, n, view) => shift(img, 0, g.neck ?? 8, view === 'side' ? [0, 0, 1, 1, 0][n] : [0, 1, 0, -1, 0][n], n === 2 ? -1 : 0),
}

const SWAMP = {
  /** Malign Crocodile: a low, armoured brute with a ridge of black spikes, blood-red eyes and a gaping maw full of teeth. */
  MalignCrocodile: {
    seed: 71, idle: 'breathe', chest: 10, attack: 'chomp', death: 'collapse', deathFx: ['3a0a08', '8a1a14', 'c43a24'],
    colors: { a: '0b1109', b: '18281a', c: '273e1f', d: '3b582b', e: '557839', f: '78984e', g: '9ab868', y: '8a8456', Y: 'b8b07a', w: 'ece4c8', m: '2a0606', M: '7a1a18', R: 'ff3418', r: '8a1408', s: '0e140c' },
    front: [
      '................',
      '................',
      '................',
      '...a..a..a..a...',
      '..asassassassa..',
      '.abcbbcbbcbbcba.',
      '.abRrcdeedcrRba.',
      'abcrrcdeedcrrcba',
      'abccddeffeddccba',
      'abcdeffggffedcba',
      '.abcdefggfedcba.',
      'aawdwdwddwdwdwaa',
      'ab.amMMMMMMma.ba',
      'aba.awmwwmwa.aba',
      'aba..abyyba..aba',
      'gcb..aabbaa..bcg',
    ],
    side: [
      '................',
      '................',
      '................',
      '.......a.a.a....',
      '......asasasa.a.',
      '.....abcbcbcaRa.',
      'aa..abcddddcdeea',
      '.ba.bcddeeeddeff',
      '..bbcddeeffedwdw',
      '...bcddeffedamMM',
      '...abcdddddcawmw',
      '....abcyyyycbaaa',
      '....aba.abYba...',
      '...abca..abca...',
      '...gcb...gcb....',
      '................',
    ],
    back: [
      '................',
      '................',
      '................',
      '...a..a..a..a...',
      '..asassassassa..',
      '.abcbbcbbcbbcba.',
      '.abcbcdbbdcbcba.',
      'abcbcddccddcbcba',
      'abccddcsscddccba',
      'abcddecsscedddba',
      '.abcdecsscedcba.',
      '..abcdcsscdcba..',
      'aba.abcsscba.aba',
      'aba..abssba..aba',
      'aba...abba...aba',
      'gcb....aa....bcg',
    ],
    portrait: { box: [2, 4, 12, 11], bg: '0e1a12' },
  },

  /** Basilisk of Darkness: a violet-black lizard crowned with a frill of bone spikes, whose glowing eyes petrify. */
  DarkBasilisk: {
    seed: 72, idle: 'breathe', chest: 8, attack: 'gaze', death: 'collapse', deathFx: ['1a0a22', '5a2a7a', 'b060e0'],
    colors: { a: '07050b', b: '17112a', c: '291d44', d: '3d2b62', e: '57418a', f: '7a62b0', k: '5e5668', K: 'c4bccc', L: 'f2eefa', R: 'ff48f0', r: '9a1890', m: '1e0618', w: 'e8e0f0' },
    front: [
      '...K...KK...K...',
      '...kK.kKKk.Kk...',
      '..kKkkKLLKkkKk..',
      '..kkaabccbaakk..',
      '...abcdeedcba...',
      '...aRrdffdrRa...',
      '...abcdffdcba...',
      '....abdeedba....',
      '....awmwwmwa....',
      '...aabcddcbaa...',
      '..abcdeffedcba..',
      '.abcbcdeedcbcba.',
      'abca.bcddcb.acba',
      'aba..abccba..aba',
      'Kaa..abbbba..aaK',
      '.....aa..aa.....',
    ],
    side: [
      '......K.K.......',
      '.....kKkKk......',
      '....kKKkKKk.....',
      '....kkabbbaa....',
      '.....abcddeba...',
      '.....abcdRreba..',
      '....abcddeefffa.',
      '....abcddwmwmwa.',
      '...abcdddbaaaa..',
      'a.abcddeedba....',
      'ba.bcddeefdba...',
      'cbabcdeeffdcba..',
      '.cbbcddddcbcba..',
      '..aa.abca.abca..',
      '.....aKa..aKa...',
      '................',
    ],
    back: [
      '...K...KK...K...',
      '...kK.kKKk.Kk...',
      '..kKkkKLLKkkKk..',
      '..kkkkKKKKkkkk..',
      '...abcddddcba...',
      '...abcdeedcba...',
      '...abcdkkdcba...',
      '....abdkkdba....',
      '....abckkcba....',
      '...aabckkcbaa...',
      '..abcdckkcdcba..',
      '.abcbcdkkdcbcba.',
      'abca.bckkcb.acba',
      'aba..abkkba..aba',
      'Kaa...akka...aaK',
      '......akka......',
    ],
    portrait: { box: [2, 0, 12, 10], bg: '120a1c' },
  },

  /** Tormented Bog Slime: murky green ooze with a drowned skull inside, weeds on its crown and bubbles that keep bursting. */
  TormentedSlimeGreen: {
    seed: 73, idle: 'wobble', attack: 'acid', death: 'splat', deathFx: ['12401a', '34922f', '9ae070'],
    colors: { a: '081608', b: '12401a', c: '1e6a28', d: '34922f', e: '58bc40', f: '9ae070', k: '061006', w: 'e8ffd8', M: '3a0a10', S: 'd0e4bc', s: '7a9a6a', v: '2a4a10', V: '4a6a18', o: 'c8ff9a' },
    front: [
      '................',
      '................',
      '................',
      '................',
      '......aaaa......',
      '....aavVVvaa....',
      '...adveeffvda...',
      '..addddeefffda..',
      '..acdkdddkeeda..',
      '.acckkddddkkdda.',
      '.accwkddddkwdca.',
      'aSSScdkkddddccba',
      'akSkcdkMMkdcccba',
      'asSscddkkdcccbaa',
      '.abbbccccccbbba.',
      '..aaaaaaaaaaaa..',
    ],
    side: [
      '................',
      '................',
      '................',
      '................',
      '......aaaa......',
      '....aavVVvaa....',
      '...adveeffvda...',
      '..addddeefffda..',
      '..acddddddkkda..',
      '.acccdddddkdkda.',
      '.acccdddddkwkca.',
      'aSSScdddddkkccba',
      'akSkcddddkMkccba',
      'asSscdddddkkccba',
      '.abbbccccccbbba.',
      '..aaaaaaaaaaaa..',
    ],
    back: [
      '................',
      '................',
      '................',
      '................',
      '......aaaa......',
      '....aavVVvaa....',
      '...advVeefvda...',
      '..adddvddeefda..',
      '..acddvdddeeda..',
      '.acccddddddeda..',
      '.acccdddddddcda.',
      'accccddddddsSsba',
      'abcccdddddcSkSba',
      'abcccccdddcsSsba',
      '.abbbccccccbbba.',
      '..aaaaaaaaaaaa..',
    ],
    extra: (n) => [['', '', '', ''], ['', '', '', '.......o'], ['', '', '........o', '......o.o'], ['', '.......o', '', '........o'], ['......o', '', '', '']][n],
    portrait: { box: [1, 4, 14, 12], bg: '0a160c' },
  },

  /** Tormented Amber Slime: thick honey-amber ooze, sharp crystals growing from its crown, a trapped beetle and long sticky drips. */
  TormentedSlimeAmber: {
    seed: 74, idle: 'wobble', attack: 'resin', death: 'splat', deathFx: ['6a3608', 'c8861c', 'ffe08a'],
    colors: { a: '1e0e02', b: '6a3608', c: '9a5a10', d: 'c8861c', e: 'e8b040', f: 'ffe08a', k: '2a1404', w: 'fff8e0', M: '4a1008', x: 'f0c040', X: 'fff4c0', q: 'a8700c', S: '3a2010', s: '5a3418', Z: '8a4a1c' },
    front: [
      '................',
      '.......X........',
      '......Xx..X.....',
      '.....qxq.Xxq....',
      '.....axqaxqa....',
      '....addeefffa...',
      '...adddeeffeda..',
      '...adkkdddkkda..',
      '..accwkddddkwca.',
      '..acckkddddkkca.',
      '.acccdddddddddca',
      '.acsSsdddkkddcca',
      '.acZSZdddkMkdcba',
      '.acsSsddddkkdcba',
      '.abbcccccccccbba',
      '..aaaaaaaaaaaaa.',
    ],
    side: [
      '................',
      '.......X........',
      '......Xx..X.....',
      '.....qxq.Xxq....',
      '.....axqaxqa....',
      '....addeefffa...',
      '...adddeeffeda..',
      '...adddddddkka..',
      '..acdddddddwkca.',
      '..accddddddkkca.',
      '.acccddddddddkca',
      '.acsSsdddddddkMa',
      '.acZSZdddddddkka',
      '.acsSsdddddddcba',
      '.abbcccccccccbba',
      '..aaaaaaaaaaaaa.',
    ],
    back: [
      '................',
      '.......X........',
      '.....X..xX......',
      '....qxX.qxq.....',
      '....axqaxqa.....',
      '...afffeeddda...',
      '..adeffeeddda...',
      '..adddddddddda..',
      '.acddddddddddca.',
      '.accdddddddddca.',
      'acddddddddddccca',
      'accddddddddsSsca',
      'abcdddddddcZSZca',
      'abcdddddddcsSsca',
      'abbcccccccccbba.',
      '.aaaaaaaaaaaaa..',
    ],
    extra: (n) => (n === 2 ? ['', '.......w'] : n === 3 ? ['', '', '..........w'] : []),
    portrait: { box: [1, 3, 14, 12], bg: '1a1006' },
  },

  /** Tormented Void Slime: violet ooze with a third eye, grasping tendrils and sparks of starlight drifting through it. */
  TormentedSlimePurple: {
    seed: 75, idle: 'wobble', attack: 'void', death: 'splat', deathFx: ['3a1458', '8030b8', 'd8a0ff'],
    colors: { a: '10051c', b: '3a1458', c: '5a2088', d: '8030b8', e: 'a858e0', f: 'd8a0ff', k: '12041e', w: 'fff0ff', M: '2a0418', x: 'ffe0ff', o: 'ff70c0', O: 'ffd0f0' },
    front: [
      '................',
      '................',
      '................',
      '.......aa.......',
      '.....aakkaa.....',
      '....adkwOkda....',
      '...addkkkkeda...',
      'a.addddddeefda.a',
      'da.adkkddkkeda.d',
      'cdaackwddwkcaadc',
      '.cdaakkddkkcadc.',
      '..acdddkkddddca.',
      '.acdxddkMMkddcda',
      'acddddddkkdddxca',
      '.abbbccccccbbba.',
      '..aaaaaaaaaaaa..',
    ],
    side: [
      '................',
      '................',
      '................',
      '.......aa.......',
      '.....aakkaa.....',
      '....addkwOka....',
      '...adddkkkkea...',
      'a.addddddeefda..',
      'da.addddddkkda..',
      'cdaacddddwkkaa..',
      '.cdaacdddkkcda..',
      '..acddddddkkdca.',
      '.acdxdddddkMMda.',
      'acdddddddddkkca.',
      '.abbbccccccbbba.',
      '..aaaaaaaaaaaa..',
    ],
    back: [
      '................',
      '................',
      '................',
      '.......aa.......',
      '.....aaddaa.....',
      '....addeefda....',
      '...adddeefeda...',
      'a.addddddeefda.a',
      'da.adddddddeda.d',
      'cdaacddxdddcaadc',
      '.cdaacdddddcadc.',
      '..acddddddddca..',
      '.acddddddxdddcda',
      'acdddddddddddca.',
      '.abbbccccccbbba.',
      '..aaaaaaaaaaaa..',
    ],
    extra: (n) => [['', '..x', '', '', '..........x'], ['', '', '.x..........x', '', ''], ['', '', '', '...x', '.........x.'], ['', '...........x', '', '', ''], ['..x', '', '', '', '.............x']][n],
    portrait: { box: [1, 3, 14, 12], bg: '140820' },
  },

  /** Lizardman: a hunched swamp warrior with a crest of spines, banded green arms, a maroon jerkin and a long fishing spear held low. */
  Lizardman: {
    seed: 76, idle: 'breathe', chest: 11, attack: 'thrust', death: 'collapse', deathFx: ['2a1a08', '6a5a22', 'aaa252'],
    colors: { a: '121206', b: '33330f', c: '57521e', d: '807a36', e: 'a69e50', f: 'cac47a', G: '3c6e46', g: '24462a', R: 'ff3a10', w: 'e6e0c0', v: '6a1818', V: 'a02c24', k: '3e5e32', K: '6e9a52', t: '3a2c1a', T: '6e5a38', s: '5a8a88', S: 'b8e8dc' },
    front: [
      '.......kk.......',
      '......kKKk......',
      '.....akKKka.....',
      '.....adeeda.....',
      '....aRdffdRa....',
      '....acdeedca....',
      '.....awbbwa.....',
      '..aa.avVVva.aa..',
      '.adGa.vVVv.aGda.',
      '.agda.avva.adga.',
      '..dGa.abba.aGd..',
      '..fda.adda.adf..',
      '................',
      '..aadGa..aGdaa..',
      '.adda.a..a.adda.',
      'afffa......afffa',
    ],
    held: (n) => ['', '', '', '', '', '', '', '', '', '', '', '', 'TtTtTtTtTtTtTs' + (n === 2 || n === 3 ? 'SS' : 'Ss')],
    side: [
      '.....kk.........',
      '....kKKk........',
      '....akKKaa......',
      '....adeeedda....',
      '....acdRdeefa...',
      '....abcdwwwwa...',
      '.....abaaaaa....',
      '....avVVa.......',
      '....adVVva......',
      '.....aVvGda.....',
      '....abba.adf....',
      '................',
      'a..aadGa........',
      'ba.adda.ada.....',
      '.cbadGaadda.....',
      '..aafffa.afffa..',
    ],
    sideHeld: (n) => ['', '', '', '', '', '', '', '', '', '', '', 'tTtTtTtTtTtT' + (n === 2 || n === 3 ? 'sSSS' : 'sSS')],
    back: [
      '.......kk.......',
      '......kKKk......',
      '.....akKKka.....',
      '.....akKKka.....',
      '....acKkkKca....',
      '....acdkkdca....',
      '.....abkkba.....',
      '..aa.avVVva.aa..',
      '.adGa.vVVv.aGda.',
      '.agda.vVVv.adga.',
      '..dGa.avva.aGd..',
      '..fda.adda.adf..',
      '.......dd.......',
      '..aadGadda.Gdaa.',
      '.adda..dd..adda.',
      'afffa..cb..afffa',
    ],
    portrait: { box: [3, 0, 10, 8], bg: '141808' },
  },

  /** Scaled Serpent: a giant anaconda, almost black-blue, with darker saddle blotches, pale yellow eyes and a long red tongue. */
  ScaledSerpent: {
    seed: 77, idle: 'sway', neck: 8, attack: 'crush', death: 'collapse', deathFx: ['0a1430', '1e3a74', '4a74b8'],
    colors: { a: '020309', b: '060c1e', c: '0c1838', d: '132856', e: '1d3c74', f: '2e568e', o: '010208', R: 'e8c820', t: 'c01828' },
    front: [
      '................',
      '.....aaaaaa.....',
      '....abcddcba....',
      '...abRdeedRba...',
      '...abcdffdcba...',
      '....abcddcba....',
      '.....abccba.....',
      '.....abcdba.....',
      '.....abcdba.....',
      '...aaabcdbaaa...',
      '..abcdoeedocba..',
      '.abcoddeeddocba.',
      'abcdeoffffeodcba',
      'abcddeeeeeeddcba',
      '.abccoddddocbba.',
      '..aaaaaaaaaaaa..',
    ],
    side: [
      '................',
      '................',
      '........aaaaaa..',
      '.......abcddRea.',
      '.......abcdeeefa',
      '.......abccccbaa',
      '.......abcda....',
      '......abcdea....',
      '......abcdda....',
      '...aaaabcddaaa..',
      '..abcdoeedocba..',
      '.abcoddeeddocba.',
      'abcdeoffffeodcba',
      'abcddeeeeeeddcba',
      '.abccoddddocbba.',
      '..aaaaaaaaaaaa..',
    ],
    back: [
      '................',
      '.....aaaaaa.....',
      '....abcddcba....',
      '...abcdoodcba...',
      '...abcdffdcba...',
      '....abcoocba....',
      '.....abccba.....',
      '.....aboova.....'.replace('v', 'b'),
      '.....abcdba.....',
      '...aaabcdbaaa...',
      '..abcdoeedocba..',
      '.abcoddeeddocba.',
      'abcdeoffffeodcba',
      'abcddeeeeeeddcba',
      '.abccoddddocbba.',
      '..aaaaaaaaaaaa..',
    ],
    tongue: { front: [6, 6], side: 4 },
    portrait: { box: [3, 1, 10, 8], bg: '060a14' },
  },

  /** Tar Cobra: a giant glossy black cobra, red spectacles on its spread hood, red eyes and fangs, dripping tar. */
  TarCobra: {
    seed: 78, idle: 'sway', neck: 10, attack: 'tar', death: 'collapse', deathFx: ['0a0a0c', '2c2a30', 'e01818'],
    colors: { a: '000000', b: '0e0c0f', c: '1c1a1f', d: '2c2a31', e: '46444d', f: '7a7886', r: '6a0808', R: 'e01818', w: 'f0e8e0', t: 'e01818' },
    front: [
      '......aaaa......',
      '.....acddca.....',
      '...aaRdeedRaa...',
      '..abcacffcacba..',
      '.abcdeawwaedcba.',
      '.abRRddeeddRRba.',
      '.abrRcdeedcRrba.',
      '.abcrrdeedrrcba.',
      '..abccdeedccba..',
      '...abcdeedcba...',
      '.....acdeca.....',
      '...aaaacdaaaa...',
      '..abcrdeedrcba..',
      '.abcdrreerrdcba.',
      'abcddeeffeeddcba',
      '.aaaaaaaaaaaaaa.',
    ],
    side: [
      '..........aaa...',
      '.........acdea..',
      '........abcdRea.',
      '.......abcdeeffa',
      '.......abccdwdaa',
      '.......abRcdda..',
      '......abrRcda...',
      '......abcrcda...',
      '.......abcda....',
      '.......abcda....',
      '.......acda.....',
      '...aaaaacdaaa...',
      '..abcrdeedrcba..',
      '.abcdrreerrdcba.',
      'abcddeeffeeddcba',
      '.aaaaaaaaaaaaaa.',
    ],
    back: [
      '......aaaa......',
      '.....acddca.....',
      '...aabcddcbaa...',
      '..abcdcddcdcba..',
      '.abcdcdeedcdcba.',
      '.abcdcdeedcdcba.',
      '.abcdrdeedrdcba.',
      '.abcdrdeedrdcba.',
      '..abcddeeddcba..',
      '...abcdeedcba...',
      '.....acdeca.....',
      '...aaaacdaaaa...',
      '..abcrdeedrcba..',
      '.abcdrreerrdcba.',
      'abcddeeffeeddcba',
      '.aaaaaaaaaaaaaa.',
    ],
    extra: (n, view) => {
      if (view === 'side') return []
      const at = (l, r) => '..' + (l ? 'a' : '.') + '..........' + (r ? 'a' : '.')
      return [...Array(9).fill(''), at(n === 1 || n === 2, n === 2 || n === 3), at(n === 2, n === 3)]
    },
    tongue: { front: [6, 5], side: 4 },
    portrait: { box: [2, 0, 12, 10], bg: '120404' },
  },
}
for (const [id, g] of Object.entries(SWAMP)) {
  g.id = id
  for (const v of ['front', 'side', 'back']) g[v].forEach((r, y) => { if (r.length > N) throw new Error(`${id} ${v} row ${y}: ${r.length}`) })
}

const PALETTES = { chomp: ['6a6048', 'e8e0c8', 'ffffff'], gaze: ['3a0a4a', 'c050ff', 'ffe0ff'], acid: ['1e6a28', '7ae850', 'e8ffd0'], resin: ['8a4a08', 'f0b030', 'fff4c0'],
  void: ['3a1458', 'c070ff', 'ffe0ff'], crush: ['0a1430', '2e5498', '9ab8f0'], tar: ['0a0a0c', 'e01818', 'ff9070'] }
const KINDS = { chomp: 'twin', gaze: 'bolt', acid: 'bolt', resin: 'bolt', void: 'bolt', crush: 'smash', tar: 'bolt' }

function view(g, n, which) {
  const grid = g[which].map((r) => r.padEnd(N, '.'))
  let i = paint(blank(), { ...g, base: {} }, grid, { seed: n })
  if (g.tongue && (n === 2 || n === 3) && which !== 'back') {
    if (which === 'side') paint(i, g, ['t'], { dx: 15, dy: g.tongue.side + (n === 3 ? 1 : 0) })
    else paint(i, g, ['.tt.', n === 3 ? 't..t' : '.tt.'], { dx: g.tongue.front[0], dy: g.tongue.front[1] })
  }
  if (g.extra) paint(i, g, g.extra(n, which))
  const held = which === 'side' ? g.sideHeld : g.held
  if (held) paint(i, g, held(n))
  return IDLE[g.idle](g)(i, n, which)
}

// --- death ----------------------------------------------------------------------------------------------------------------------------
function death(g, lit) {
  const base = lit(view(g, 0, 'front')), fx = g.deathFx
  const tint = (img, k) => img.map((r) => r.map((p) => p && [...p.slice(0, 3).map((v, c) => Math.min(255, Math.round(v + ([255, 90, 70][c] - v) * k))), 255]))
  const pool = (i, w, f) => { for (let x = Math.max(0, 8 - w); x < Math.min(N, 8 + w); x++) if (noise(x, 15, f) < 0.85) i[15][x] = [...hex(fx[x % 2 ? 0 : 1]), 255] }
  const spray = (i, t, f) => [[-2.6, -2.4], [2.4, -2.8], [-1, -3.4], [1.4, -2], [3, -1.4], [-3.2, -1]].forEach(([vx, vy], k) => {
    const x = Math.round(7.5 + vx * t), y = Math.round(10 + vy * t + 0.9 * t * t); if (x >= 0 && x < N && y >= 0 && y < N) i[y][x] = [...hex(fx[(k + f) % 3]), 255] })
  const down = (k, f, gone) => {
    const s = g.death === 'splat' ? squash(base, -Math.round(k * 9)) : shift(squash(base, -Math.round(k * 5)), 0, 15, 0, 0)
    const i = s.map((r, y) => r.map((p, x) => (p && noise(x, y, g.seed + f) < gone ? null : p)))
    return i
  }
  const frames = [tint(base, 0.55)]
  frames.push((() => { const i = down(0.15, 1, 0); spray(i, 1, 1); return i })())
  frames.push((() => { const i = down(0.4, 2, 0.05); spray(i, 2, 2); pool(i, 3, 2); return i })())
  frames.push((() => { const i = down(0.6, 3, 0.25); spray(i, 3, 3); pool(i, 5, 3); return i })())
  frames.push((() => { const i = down(0.75, 4, 0.55); pool(i, 6, 4); return i })())
  frames.push((() => { const i = down(0.85, 5, 0.85); pool(i, 7, 5); return i })())
  return frames
}

// --- portrait: a close crop of the sprite's head, scaled up soft and painted over with grain, like the originals -------------------------
async function portrait(g, lit) {
  const [x, y, w, h] = g.portrait.box, src = lit(view(g, 0, 'front')), bg = hex(g.portrait.bg)
  const crop = Buffer.alloc(w * h * 4)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = src[y + j]?.[x + i]; crop.set(p ?? [...bg, 255], (j * w + i) * 4) }
  const { data } = await sharp(crop, { raw: { width: w, height: h, channels: 4 } }).resize(N, N, { kernel: 'cubic', fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < N * N; i++) { const k = 0.88 + noise(i % N, Math.floor(i / N), g.seed + 9) * 0.24; for (let c = 0; c < 3; c++) data[i * 3 + c] = Math.max(0, Math.min(255, Math.round(data[i * 3 + c] * k))) }
  return sharp(data, { raw: { width: N, height: N, channels: 3 } }).png()
}

/** `v1`: the first version, without the light pass, written as `<Image>V1*`. */
export async function build(base, { v1 = false } = {}) {
  const g = SWAMP[base], id = v1 ? `${base}V1` : base, lit = v1 ? (i) => i : shade, dir = join(ROOT, 'public/assets/monsters'), F = [0, 1, 2, 3, 4]
  const right0 = F.map((n) => view(g, n, 'side'))
  const idle = F.map((n) => lit(view(g, n, 'front'))), right = right0.map(lit), up = F.map((n) => lit(view(g, n, 'back'))), left = right0.map((i) => lit(mirror(i)))
  const atk = attackSheet({ ...g, fx: PALETTES[g.attack], kind: KINDS[g.attack] }, { down: idle[0], left: left[0], right: right[0], up: up[0] })
  await gif(idle, IDLE_DELAYS, 0).toFile(join(dir, `${id}.gif`))
  await sharp(await toPng(sheet([left, right, up], N, N))).toFile(join(dir, `${id}_turn.png`))
  await sharp(await toPng(sheet(atk, 32, 24))).toFile(join(dir, `${id}_attack.png`))
  await gif(death(g, lit), DEATH_DELAYS, 1).toFile(join(dir, `${id}_death.gif`))
  await (await portrait(g, lit)).toFile(join(dir, `portraits/${id}.png`))
  return { idle, left, right, up }
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2), v1 = args.includes('--v1'), named = args.filter((a) => a !== '--v1')
  for (const id of named.length ? named : Object.keys(SWAMP)) { await build(id, { v1 }); console.log(`${id}${v1 ? 'V1' : ''}: idle + turn + attack + death + portrait`) }
}
