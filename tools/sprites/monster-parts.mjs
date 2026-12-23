// Still side and back poses of every monster, drawn by hand over its palette, and the reader of its front frames. Used by the generators.
import { ROOT, sharp, man } from './env.mjs'
import { readFileSync } from 'node:fs'
export const PAL = JSON.parse(readFileSync(new URL('monster-palettes.json', import.meta.url), 'utf8'))
Object.assign(PAL.Goblin, { R: '8a2c10' })
Object.assign(PAL.GoblinMarauder, { R: '963812' })

// `side`: facing right, without what the hands hold. `near`/`far`: held things over/behind the body when facing right (R) or left (L, drawn
// facing right too and mirrored afterwards). `back`: patches over the mirrored front.
export const M = {
  Bat: { side: [
    '', '', '.....f..f', '.....fd.ff', '.....cfjffc', '....cfjjikfc', '....cfijiiiijc', '....cfiijiic', '...cfhiijif', '...cfhhiiif',
    '..cfhihfiif', '..chihhfif', '..fhhfhc.if', '.chfhc...hf', '.ch.c'],
  back: [[4, 6, 'ciijif'], [5, 6, 'dfijif'], [6, 5, 'cfijjif'], [7, 5, 'cfiijif'], [8, 5, 'ffiijif']] },
  BlackKnight: { side: [
    '...hh..egge', '...hje.ciiiic', '...ljhciikkkiid', '....mjhikkkkkic', '....cmlikkkkiie', '....bglkkkkgedd', '....bcgikkgcafa', '....bdgikgeaaaa',
    '....abegggebdgk', '.....bdegbbceg', '.....abcgigcgd', '....bbaabegbb', '....babaaddab', '....bbaabcdab', '....bbaabbaab', '....bbaaaaaab',
    '....bbaaabbaa', '.....baaabaab', '.....accaaccab', '.....acca.acca'],
  farR: [[10, 12, 'bb'], [11, 12, 'bbb'], [12, 12, 'bbb'], [13, 12, 'bbb'], [14, 12, 'bbb'], [15, 12, 'bba'], [16, 12, 'ba']],
  nearR: [[7, 13, 'dedh'], [8, 13, 'hede'], [9, 13, 'eehhh'], [10, 13, 'ehede'], [11, 13, 'dedej'], [12, 14, 'ddh'], [13, 15, 'd'], [14, 15, 'd'], [15, 15, 'd'], [16, 15, 'd'], [17, 15, 'd'],
    [11, 6, 'cde'], [12, 6, 'dgeca'], [13, 7, 'cdeegige']],
  farL: [[7, 13, 'dedh'], [8, 13, 'hede'], [9, 13, 'eehhh'], [10, 13, 'ehede'], [11, 13, 'dedej'], [12, 14, 'ddh'], [13, 15, 'd'], [14, 15, 'd'], [15, 15, 'd'], [16, 15, 'd'], [17, 15, 'd'], [13, 12, 'ege']],
  nearL: [[9, 6, 'cbbbbc'], [10, 5, 'cbbbbbba'], [11, 5, 'bbbccbba'], [12, 5, 'bbceecba'], [13, 5, 'bbceecba'], [14, 5, 'bbbccbba'], [15, 5, 'bbbbbbba'], [16, 5, 'abbbbbaa'], [17, 6, 'aabbaa']],
  back: [[4, 5, 'ciikkkkicd'], [5, 5, 'cgikkkkigc'], [6, 6, 'cgikkigc'], [7, 6, 'bdgiigdb'], [8, 5, 'babdggdbab'], [9, 6, 'bbcddcbb'], [10, 6, 'cbbbbbbc'],
    [11, 5, 'cbbabbabbc'], [12, 5, 'cbbabbabbc'], [13, 5, 'cbbabbabbc'], [14, 5, 'bbbabbabbb'], [15, 5, 'bbaabbaabb'], [16, 5, 'bbaabbaabb'], [17, 5, 'abaabaaaba']] },
  Boss_1: { clear: [[0, 0, 20, 3]], side: null, sidePatch: [
    [0, 7, 'gg'], [1, 7, 'gg'], [2, 7, 'gg'], [0, 12, 'g'], [1, 12, 'g'], [2, 12, 'g'],
    [7, 8, 'eeeeekkkke'], [8, 5, 'eeeeeeehkkffk'], [9, 4, 'eeeeeeeijkkfbbf'], [10, 5, 'eeeeeekkkkfaaf'], [11, 5, 'eeeeeekkkkfaaf'], [12, 5, 'eeeeeekkkkfaaf'],
    [13, 5, 'eeeeeeehkkffk'], [14, 5, 'eeeeeeehkkffk'], [15, 7, 'eeeeeekkkke']],
  back: [[7, 6, 'eeeeeeeee'], [8, 5, 'eeeeeeeeeee'], [9, 4, 'eeeeedeeeeee'], [10, 4, 'eeeeddeeeeeee'], [11, 4, 'eeeeeeeeedeee'], [12, 4, 'eeedeeeeddeee'],
    [13, 4, 'eeddeeeeeeee'], [14, 5, 'eeeeeedeeee'], [15, 6, 'eeeeeddeee'], [6, 8, 'dd'], [5, 11, 'd']] },
  FireElemental: { squeeze: 0.76, sidePatch: [[7, 5, 'dcdeig'], [8, 5, 'cdgeeg'], [9, 5, 'cdeegfb'], [10, 6, 'gegeca'], [11, 6, 'gegdca'], [12, 6, 'bhgdhc'], [13, 8, 'eab'], [14, 7, 'eebb'],
    [17, 7, 'gdb'], [18, 6, 'ggdb'], [19, 6, 'higb'], [20, 6, 'hiheb'], [21, 6, 'gkheb'], [22, 6, 'gkkhb'], [23, 6, 'hlkgb'], [24, 7, 'hlkgb'], [25, 7, 'gklkb'], [26, 7, 'gimlgb'], [27, 8, 'glmg'], [28, 8, 'dhkb']],
  back: [[8, 5, 'geekgecb'], [9, 5, 'cdgkhgdc'], [10, 5, 'bghkkgeb'], [11, 5, 'ceghhgeb'], [12, 5, 'dghkhgdc'], [13, 5, 'cdeggedc'], [14, 4, 'beghkhgeb']] },
  Goblin: { side: [
    '.....gggg', '....jmmmmji', '...ijmmmmmmj', '...jjmmmmmmj', '...ijjmmmmjii', 'gg.bijlljbbbb', '.jigbhlkibReib', '..bihbhiiigijjg', '...bibbhiiggbij', '....abbghhaab',
    '....bbibbhbb', '....bbhibbhb', '....abbhhbba', '....aaccccca', '....aaceacea', '....aaca.aca'],
  farR: [[8, 14, 'd'], [9, 14, 'd'], [10, 13, 'dd'], [11, 13, 'd'], [12, 12, 'dd'], [13, 12, 'd']],
  nearR: [[9, 5, 'ccc'], [10, 4, 'caeac'], [11, 4, 'ceeea'], [12, 4, 'caeac'], [13, 5, 'ccc']],
  farL: [[10, 12, 'c'], [11, 12, 'cc'], [12, 12, 'cc'], [13, 12, 'c']],
  nearL: [[9, 15, 'd'], [10, 15, 'd'], [11, 14, 'dd'], [12, 13, 'dd'], [13, 12, 'dd'], [10, 6, 'ii'], [11, 6, 'jiig'], [12, 8, 'jiiji']],
  back: [[4, 4, 'jmmmmmmj'], [5, 4, 'ijllllji'], [6, 4, 'hijlljih'], [7, 4, 'ghijjihg'], [8, 5, 'bghhgb'], [9, 4, 'gbggggbg'], [10, 4, 'bbgbbgbb'], [11, 5, 'bghhgb'], [12, 5, 'bbggbb']] },
  GoblinMarauder: { side: [
    '....hihiihh', '...hiikkkkhe', '...iikkkkkkie', '...hiikkkkkhe', '...hiiikkkhee', 'gg.eehhiihhde', '.mdgdeeehhfRd', '..djgbdgjmlgjjg', '...bdgbjjmgbdmj', '....bbdgjjbbb',
    '....eeddgdee', '....eehdgdhe', '....bhhddhhb', '....acffffca', '....acffacfa', '....acca.acc'],
  farR: [[0, 15, 'k'], [1, 15, 'k'], [2, 15, 'h'], ...Array.from({ length: 13 }, (_, i) => [3 + i, 15, 'c']), [11, 12, 'gg']],
  nearR: [[10, 5, 'gd'], [11, 5, 'jgd'], [12, 6, 'jlk'], [12, 9, 'i'], [13, 8, 'ihh'], [14, 9, 'kih'], [15, 10, 'kih']],
  farL: [[12, 12, 'ih'], [13, 12, 'ih'], [14, 13, 'ih'], [15, 13, 'ih']],
  nearL: [[0, 15, 'k'], [1, 15, 'k'], [2, 15, 'h'], ...Array.from({ length: 13 }, (_, i) => [3 + i, 15, 'c']), [10, 6, 'gd'], [11, 6, 'jjgg'], [12, 9, 'gjjlml']],
  back: [[4, 4, 'hikkkkih'], [5, 4, 'hiikkiih'], [6, 4, 'ehiiiihe'], [7, 5, 'dghhgd'], [8, 5, 'bgjjgb'], [9, 5, 'bdggdb'], [10, 5, 'eedgee'], [11, 5, 'edggde'], [12, 5, 'edggde']] },
  Golem: { side: [
    '.......ghgc', '......gghhgec', '....chgggffie', '...ghhjhgffdgc', '..ghjjhgebbgeb', '.chjllljhgeahg', '.gjlmllkjhgbhhc', '.ghlmlkjhgebghc', '.ecjkkjhgecbgec', '..cghjjhhgcbhgb',
    '..bcgjkkhgcagec', '..acggjkjhebeca', '...abhjkkhgbca', '...achhjjhgab', '...bgeghhgceb', '..acgba.gccbca'],
  back: [[1, 5, 'hghhgg'], [2, 4, 'ghjjjhhg'], [3, 4, 'hjkkkjhg'], [4, 5, 'gjkkjg'], [5, 5, 'jkhchj'], [6, 4, 'jlkhchkl'], [7, 4, 'hklhchlk'], [8, 4, 'ghkjchkj'], [9, 5, 'ghkchk'],
    [10, 5, 'cghchg'], [11, 5, 'cghchg'], [12, 5, 'bcgcgc']] },
  Gorgon: { side: [
    '..bbg..acc..g', '.b..gca..gca', '.gb..accccccag', '...gacccgcccca', 'bbgacgccccdddg', 'g..acccagdddmda', '.gaccgcaddjjjd', '.ba.cacadjjjjkk', '..g.acaaddjja', '.....aacjja',
    '.....acdhhdda', '......cdhhddee', '.aac..cdhhda.e', 'accgca.dhhda', 'acbcccgcdhca', '.aaccggccaa'],
  back: [[4, 4, 'accgccca'], [5, 4, 'agcccgca'], [6, 4, 'accgccga'], [7, 4, 'gcccgcca'], [8, 5, 'acgcca'], [9, 5, 'agccga'], [10, 6, 'dcgd'], [11, 6, 'dhhd']] },
  IceGolem: { side: [
    '...el.ceec', '...emlefmmle', '...eemmmmlghe', '....dhhlghhhe', '...cdhhhhhhhhe', '...cfhhjhhhhhh', '...bdfhhhhhihh', '...bcfhjhhhghj', '...bcdfhhhhfdh', '..bdfmmmmmmmkf',
    '.cfjlmmlkkkjec', '.dkmmlkjdccdd', '.ekmlkjecddcb', '.ekmkjjebefeca', '.dkllkjeceeedb', '.cfkkjjebdeedb', '..bdjjfcacccba', '..bfkkjecbcdb', '..elmlkjebckec', '..dkmlkjdabmjc',
    '..bfkkjecacfdb', '..accddcaaaccd'],
  back: [[1, 5, 'hhfehhhhhee'], [2, 5, 'jhhhhhhhhhe'], [3, 5, 'hhhjjhhhhhd'], [4, 5, 'jhhhhhhhhhd'], [5, 5, 'hhjhhjhhhhd'], [6, 4, 'dhhhhhhhhhhd'], [7, 4, 'chfhhhhjhhfd'], [8, 4, 'cddfhhhhhffd'],
    [11, 5, 'dfkkkkfd'], [12, 5, 'cehjjhec'], [13, 5, 'befhhfeb'], [14, 5, 'befhhfeb'], [15, 5, 'bcefffcb'], [16, 5, 'abcddcba']] },
  Imp: { side: [
    '', '', '', '...e...e', '..ehe..gge', '..ehhegghhge', '.ehghegjjhhbe', '.ehgeghhhfgbge', '.egheghgbbggghl', 'ehgeheggbbbhgd', 'ehgehhebgeggb', 'egehgeebhgbe.l', 'eg.hge.bghbebl', 'e..ge..bbggb', '.......bibbe', '.......kdd'],
  back: [[5, 5, 'hjhhjh'], [6, 4, 'eghjjhge'], [7, 5, 'gghhgg'], [8, 4, 'ebggggbe'.replace(' ', '')], [9, 4, 'ebghhgbe'], [10, 5, 'ebggbe'], [11, 5, 'bbggbb'], [12, 4, 'bbbggbbb']] },
  IronGolem: { side: [
    '......aaaaa', '....baaaaaaab', '...aaaaaaaaaaa', '...aaaaaaaaaaaa', '...aaaaaaaddbaa', '...aaaaaaacfjfb', '...aaaaabbhfldj', '...aaaaaabhdmmc', '...aaaaaabcgdfj', '...aaaaaaabfffd',
    '...abaaaaaaaaa', '...bbecgggcccb', '..bbffjcaaaecb', '..bfjljfbaabdc', '..bfjlljfbabdd', '..bdfjjfdbaadd', '..abdffdbbbjjb', '..bfjjjfbabllf', '..bdjlljfbbdfd', '...bfjjfbddbbb',
    '...ddfgfddllfb', '...dddfddfjljd', '...dddddddddddd'],
  back: [[2, 6, 'abddba'], [3, 5, 'abdffdba'], [4, 4, 'aabdffdbaa'], [5, 4, 'aaabddbaaa'], [6, 4, 'aaabddbaaa'], [7, 4, 'aaaabbaaaa'], [8, 4, 'aaaabbaaaa'], [9, 4, 'baaaaaaaab'],
    [12, 6, 'bdffdb'], [13, 6, 'dfjjfd'], [14, 6, 'dfjjfd'], [15, 6, 'bdffdb'], [16, 6, 'bbddbb'], [19, 7, 'ddd'], [18, 7, 'bdb']] },
  Leech: { side: [
    '', '', '.....bccdccb', '...bcddcddcdcb', '..bcdddcdgdcddcb', '.bcddgdbdggcbdgcb', '.bcdggcbdggdbdggcb', 'bcddggcbdgjdbcggjc', 'bcdgggcbdgjdbcgjjg', 'bcddgdcbcdgdbcgjfg',
    'bccdddcbcdddbbdgjg', '.bccddbacddcabcdgc', '.abccdbabcdcabkkck', '.aabccbaabccabkmll', '..abbbaaabbba.klmk', '..b.ab.ab.ab..e.ke', '..b..b..b..b'],
  backFull: [
    '', '......bccccb', '....bccdgdccb', '...bccdgggdccb', '...bbbbccccbbb', '..bccddggggddccb', '..bcddggjjggddcb', '..bbbcccccccccbb', '.bccdddggggdddccb', '.bcddgggjjgggddcb',
    '.bbbccccccccccbbb', '.bccdddggggdddccb', '.abccddddddddccba', '.aabbccccccccbbaa', '.a.abbccccccbba.a', '..b.aabbbbbbaa.b', '..b..a.a..a.a..b'] },
  Viper: { side: [
    '.......aaaaa', '.....aachhcaa', '....achfffhdca', '....adfffgfffca', '...acffcdhfffdca', '...adffcccfffifa', '...acffaacefffffca', '...abefcaaaceffhca', '....adefca.aaccaja', '....acdefca.....j.j',
    '.....acefdca', '.....abdffdca', '......acdffdca', '...aaaabcdfffca', '..acdhaabcdhffca', '.acffdbbbchhgfca', '.adfca...acllgfa', '.acfd....abllgca', '.aceda..acdglgca', '.abcdccbcdfhlgda',
    '..abdfhhfffhgdca', '..aabcdffdcdhcba', '...aaabccbbccaa', '.....aaaaaaaa'],
  back: [[3, 6, 'acefeca'], [4, 5, 'aceffefeca'], [5, 5, 'acefhhfeca'], [6, 5, 'acfhkkhfca'], [7, 5, 'acefhhfeca'], [8, 5, 'aacefgecaa'], [9, 5, 'aaceffecaa'], [10, 6, 'aacefcaa'], [11, 7, 'acefca'], [12, 7, 'aaccaa']] },
}

const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(255)
export const mirror = (img) => img.map((r) => [...r].reverse())
const copy = (img) => img.map((r) => [...r])
const empty = (w, h) => Array.from({ length: h }, () => Array(w).fill(null))
export async function frame(id, n = 0) {
  const s = man[`monsters/${id}`], [w, h] = [s.frameWidth, s.frameHeight]
  const b = await sharp(`${ROOT}public/${s.url}`).extract({ left: 0, top: n * h, width: w, height: h }).ensureAlpha().raw().toBuffer()
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => { const i = (y * w + x) * 4; return b[i + 3] < 128 ? null : [...b.subarray(i, i + 3), 255] }))
}
/** Bodies facing right (one per hand order) and from behind; `held: 'shield'` leaves the weapon out (Goblin). */
export async function poses(id, held = 'all') {
  const m = M[id], front = await frame(id), [h, w] = [front.length, front[0].length]
  const paint = (img, runs = []) => {
    for (const [y, x, str] of runs) [...str].forEach((c, i) => {
      if (c === '.' || !img[y] || x + i >= w) return
      if (!PAL[id][c]) throw new Error(`${id}: no colour "${c}" in ${str}`)
      img[y][x + i] = hex(PAL[id][c])
    })
    return img
  }
  const grid = (rows) => rows.map((s, y) => { if (s.length > w) throw new Error(`${id} row ${y}: ${s.length} > ${w}`); return [y, 0, s] })
  const side = (near, far, left) => {
    if (held === 'shield') { if (left) near = []; else far = [] }
    if (m.side) return paint(paint(paint(empty(w, h), far), grid(m.side)), near)
    let img = copy(front)
    for (const [x, y, cw, ch] of m.clear ?? []) for (let j = y; j < y + ch; j++) for (let i = x; i < x + cw; i++) img[j][i] = null
    if (m.squeeze) img = img.map((r) => r.map((_, x) => r[Math.round((x - (w - 1) / 2) / m.squeeze + (w - 1) / 2)] ?? null))
    return paint(img, m.sidePatch)
  }
  return { right: side(m.nearR ?? [], m.farR ?? []), leftAsRight: side(m.nearL ?? m.nearR ?? [], m.farL ?? m.farR ?? [], true), up: m.backFull ? paint(empty(w, h), grid(m.backFull)) : paint(mirror(front), m.back) }
}
