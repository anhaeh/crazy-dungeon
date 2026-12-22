// Skill sheets of the wizard, priest and archer, frames of 32x24 with the feet at the bottom centre.
// Turning ones: rows down, left, right, up x 5 frames; the priest's heal: one row of 6.
//   node tools/sprites/gen-heroes-skills.mjs
import { OUT, ROOT, sharp } from './env.mjs'
import { art, big, body, C, H, hex, line, low, ORB1, ORB2, put, staff, stamp, view, W, without } from './gen-heroes-attack.mjs'
import { blank, blit, HEROES, mirror, original, paint } from './gen-heroes-walk.mjs'
Object.assign(C, {
  O: 'ff8a2a', R: 'c23a14', k: '4a4248', K: '6f646c', V: '6b5a86', v: '8a78a8', U: '4a3d60',
  D: 'c81414', F: 'ff5a5a', P: 'ffc4c4', d: '6e0909', e: '4cd964', E: 'c4ffcf', B: 'e6dcc6', n: 'a89a80',
})
const aura = (img, c) => {
  const solid = img.map((r) => r.map(Boolean))
  solid.forEach((r, y) => r.forEach((s, x) => { if (!s && [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([i, j]) => solid[y + j]?.[x + i])) img[y][x] = hex(C[c]) }))
}
const cross = (i, x, y, c = 'e', m = 'E') => { line(i, x - 1, y, x + 1, y, c); line(i, x, y - 1, x, y + 1, c); put(i, x, y, m) }
const recolour = (rows, map) => rows.map((s) => [...s].map((c) => map[c] ?? c).join(''))
const fire = (rows) => recolour(rows, { 0: 'q', 1: 'Y', 2: 'O', 3: 'R' })
/** Fixed spiky outline, so every view shows the same burst. */
const SPIKE = [1, 0.72, 0.95, 0.66, 1.05, 0.78, 0.9, 0.7, 1.08, 0.74, 0.92, 0.68]
const spike = (a) => { const t = ((a / (2 * Math.PI)) * 12 + 12) % 12, i = Math.floor(t); return SPIKE[i] + (SPIKE[(i + 1) % 12] - SPIKE[i]) * (t - i) }
const burst = (i, cx, cy, r, cols, hole = 0) => {
  for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {
    const px = Math.round(cx) + x, py = Math.round(cy) + y, dx = px - cx, dy = py - cy
    const d = Math.hypot(dx, dy) / (r * spike(Math.atan2(dy, dx)))
    if (d <= 1 && d >= hole) put(i, px, py, cols[Math.min(cols.length - 1, Math.floor(((d - hole) / (1 - hole)) * cols.length))])
  }
}
const embers = (i, cx, cy, list) => list.forEach(([x, y, c]) => put(i, cx + x, cy + y, c))
const lay = (rights, down, up) => [down, rights.map(mirror), rights, up]

// ---------- wizard ----------
function wizard(h, front) {
  const noHands = (s) => without(s, (x, y) => y === 13 && (x <= 3 || x >= 12))
  const F = noHands(front), B = noHands(paint(blit(blank(), front, 0, 0), h.pal, h.back))
  const near = (i) => { art(i, 5, 11, ['bccb', '.bbccc', '...bb']); art(i, 11, 12, ['HH']) }
  const far = (i) => { art(i, 6, 10, ['bccccc', '.bbbbbb', '...bb']); art(i, 12, 10, ['HH', '.H']) }
  const raised = (i) => { art(i, 7, 9, ['..bcc', '.bbcb', 'bbb']); art(i, 12, 7, ['HH', 'H.']) }
  const side = (poses, fx, backs) => view([[body(h, 0), -1], [body(h, 1), 0], [body(h, 1), 0], [body(h, 1), 0], [body(h, 1)]], backs, poses.map((p, k) => (i) => { p(i); fx[k](i) }))
  const hands = (y, gap) => (i) => { art(i, 7 - gap, y, ['HH']); art(i, 7 + gap, y, ['HH']) }
  const EMB = [[-5, -3, 'O'], [4, -5, 'O'], [0, -6, 'Y'], [-3, 2, 'R'], [3, 1, 'Y'], [5, -1, 'R'], [-1, -2, 'K'], [1, -3, 'k'], [2, -2, 'K'], [-2, -4, 'k']]
  const boom = (cx, cy) => [
    (i) => burst(i, cx, cy, 6.5, ['q', 'q', 'Y', 'O', 'R']),
    (i) => { burst(i, cx, cy, 7.5, ['Y', 'O', 'R'], 0.5); burst(i, cx, cy, 3, ['K', 'k']) },
    (i) => embers(i, cx, cy, EMB),
  ]
  const [R2, R3, R4] = boom(17.5, 7.5), [D2, D3, D4] = boom(7.5, 14.5), [U2, U3, U4] = boom(7.5, -3.5)
  const explosion = lay(
    side([near, far, far, far, near], [
      (i) => art(i, 12, 8, fire(ORB1)), (i) => art(i, 14, 6, fire(ORB2)), R2, R3, R4]),
    view([[F], [low(F)], [low(F)], [low(F)], [low(F)]], null, [
      (i) => { hands(11, 3)(i); art(i, 6, 10, fire(['.22.', '2002', '2002', '.22.'])) },
      (i) => { hands(12, 5)(i); art(i, 5, 10, fire(ORB2)) },
      (i) => { D2(i); hands(12, 6)(i) }, (i) => { D3(i); hands(12, 6)(i) }, (i) => { D4(i); hands(13, 5)(i) }]),
    view([[B], [B, 0, -1], [low(B)], [low(B)], [low(B)]], [
      (i) => art(i, 5, -5, fire(ORB2)), (i) => art(i, 5, -7, fire(ORB2)), U2, U3, U4,
    ], [hands(8, 6), hands(4, 7), hands(6, 7), hands(7, 7), hands(10, 6)]),
  )

  const CLOUD = ['...vvv..vv..', '.vvVVvvvVVv.', 'vVVVVVVVVVVV', '.UUVUUUVUUU.']
  const cloud = (i, x, y, full = true) => art(i, x, y, full ? CLOUD : ['...v.....v..', '.vV..vv.VV..', '..VV.VVV..V.', '....U...U...'])
  /** Lightning from (x, y0) down to y1: slanted strokes joined by a sideways jump. */
  const bolt = (i, x, y0, y1, dir = 1) => {
    for (let y = y0, k = 0; y <= y1; y++, k++) {
      const o = 2 - (k % 5)
      if (k % 5 === 4 && y < y1) line(i, x + dir * o, y, x + dir * 2, y, 'O')
      put(i, x + dir * (o + 1), y, 'O'); put(i, x + dir * o, y, k % 5 === 4 ? 'Y' : 'q')
    }
  }
  const hit = (i, x, y) => { line(i, x - 3, y, x + 3, y, 'O'); line(i, x - 1, y, x + 1, y, 'q'); put(i, x - 3, y - 2, 'Y'); put(i, x + 3, y - 2, 'Y'); put(i, x, y - 1, 'Y') }
  const storm = lay(
    side([raised, raised, raised, raised, near], [
      (i) => cloud(i, 12, -8, false),
      (i) => { bolt(i, 17, -4, 14); cloud(i, 12, -8) },
      (i) => { bolt(i, 20, -4, 14, -1); cloud(i, 12, -8) },
      (i) => { bolt(i, 14, -4, 14); bolt(i, 20, -4, 14); hit(i, 18, 15); cloud(i, 12, -8) },
      (i) => { cloud(i, 12, -8, false); put(i, 17, 13, 'Y'); put(i, 20, 11, 'O'); put(i, 15, 15, 'O') }]),
    view([[F], [low(F)], [low(F)], [low(F)], [low(F)]], null, [
      (i) => { hands(9, 7)(i); cloud(i, 2, -8, false) },
      (i) => { hands(8, 7)(i); bolt(i, -2, -4, 14); cloud(i, -3, -8); cloud(i, 7, -8) },
      (i) => { hands(8, 7)(i); bolt(i, 17, -4, 14, -1); cloud(i, -3, -8); cloud(i, 7, -8) },
      (i) => { hands(8, 7)(i); bolt(i, -2, -4, 14); bolt(i, 17, -4, 14, -1); hit(i, 7, 15); hit(i, -2, 15); hit(i, 17, 15); cloud(i, -3, -8); cloud(i, 7, -8) },
      (i) => { hands(12, 6)(i); cloud(i, 2, -8, false); put(i, -2, 13, 'Y'); put(i, 17, 12, 'O') }]),
    view([[B], [low(B)], [low(B)], [low(B)], [low(B)]], [
      (i) => cloud(i, 2, -8, false),
      (i) => { bolt(i, 3, -5, 3); cloud(i, 2, -8) },
      (i) => { bolt(i, 12, -5, 3, -1); cloud(i, 2, -8) },
      (i) => { bolt(i, 0, -5, 5); bolt(i, 7, -5, 2); bolt(i, 15, -5, 5, -1); cloud(i, -3, -8); cloud(i, 7, -8) },
      (i) => cloud(i, 2, -8, false),
    ], [hands(7, 7), hands(5, 7), hands(5, 7), hands(4, 7), hands(10, 6)]),
  )
  return { explosion, storm }
}

// ---------- priest ----------
async function priest(h, front) {
  const gold = ([r, g, b]) => r >= 0xc0 && g >= 0x5a && b < 0x12
  const noStaff = (s) => without(s, (x, _y, p) => x <= 5 && gold(p), (x, y) => (x >= 4 && y <= 9 ? hex('9d2809') : null))
  const F = noStaff(front), B = paint(mirror(F), h.pal, h.back)
  const drop = (i, x, y) => art(i, Math.round(x), Math.round(y), ['.F.', 'FPD', '.D.'])
  /** Four drops along a curve from the target `a` to the staff `b`, bulging through `m`; `t` = how far they are. */
  const stream = (i, a, m, b, t) => { for (let k = 0; k < 4; k++) {
    const u = t - k * 0.17
    if (u < 0 || u > 1) continue
    drop(i, (1 - u) ** 2 * a[0] + 2 * u * (1 - u) * m[0] + u * u * b[0] - 1, (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * m[1] + u * u * b[1] - 1)
  } }
  const glow = (i, x, y, big_) => burst(i, x, y, big_ ? 5 : 3.6, big_ ? ['P', 'F', 'D', 'd'] : ['F', 'D', 'd'])
  const crosses = (i, list) => list.forEach(([x, y]) => cross(i, x, y))
  /** Body and staff share the glow, so the aura is drawn around both. */
  const drainFrame = (b, hold, sun, k, paths, marks) => {
    const img = big()
    if (k === 3 || k === 4) { const s = big(); stamp(s, b); aura(s, k === 3 ? 'D' : 'F'); stamp(img, s, -8, -8) }
    glow(img, sun[0], sun[1], k === 3)
    if (k !== 3 && k !== 4) stamp(img, b)
    hold(img)
    for (const [a, m] of paths) if (k >= 1 && k <= 3) stream(img, a, m, sun, [0, 0.45, 0.8, 1.2][k])
    if (k === 4) crosses(img, marks)
    return img
  }
  const drainView = (bodies, hold, sun, paths, marks) => [0, 1, 2, 3, 4].map((k) => drainFrame(bodies[k ? 1 : 0], hold, sun, k, paths, marks))
  const drain_life = lay(
    drainView([body(h, 0), body(h, 1)], (i) => { staff(i, 14, 14, 14, -4); art(i, 7, 10, ['rrr', '.rrru']); art(i, 12, 10, ['HHH']) }, [14, -4], [[[22, 12], [23, 0]], [[20, 14], [18, 4]]], [[-1, 5], [17, 6], [1, -3]]),
    drainView([F, low(F)], (i) => { staff(i, 2, 13, 2, -5); art(i, 1, 10, ['HH']) }, [2, -5], [[[-3, 15], [-7, 4]], [[14, 15], [20, -4]]], [[-4, 6], [17, 4], [11, -4]]),
    drainView([B, low(B)], (i) => { staff(i, 14, 13, 14, -5); art(i, 13, 10, ['HH']) }, [14, -5], [[[2, -7], [8, -8]], [[-3, -4], [6, -3]]], [[-3, 5], [18, 5], [4, -4]]),
  )

  const strip = await sharp(ROOT + 'public/assets/sprites/heroes__priest.png').ensureAlpha().raw().toBuffer()
  const shut = blank()
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = ((2 * 16 + y) * 16 + x) * 4; if (strip[i + 3] >= 128) shut[y][x] = [...strip.subarray(i, i + 3), 255] }
  const P = noStaff(shut)
  const beams = (i, to, cols) => { for (const [x, c, from] of cols) line(i, x, from, x, to, c) }
  const ring = (i, rx, c) => { for (let a = 0; a < 360; a += 3) put(i, 7.5 + Math.cos(a * Math.PI / 180) * rx, 14 + Math.sin(a * Math.PI / 180) * 1.4, c) }
  const wide = [[-4, 'y', -1], [6, 'Y', -8], [7, 'q', -8], [10, 'q', -8], [11, 'Y', -8], [15, 'Y', -6], [18, 'y', -2]]
  const thin = [[6, 'y', -8], [11, 'y', -8], [15, 'y', -3]]
  const pray = (before, halo, after) => {
    const b = big(), img = big()
    stamp(b, P)
    if (halo) aura(b, halo)
    before?.(img)
    stamp(img, b, -8, -8)
    staff(img, 1, 13, 1, -5); art(img, 1, 10, ['HH'])
    after?.(img)
    return img
  }
  const shine = (i, r) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(i, 1 + dx * 2, -5 + dy * 2, 1 + dx * r, -5 + dy * r, 'q'); art(i, 0, -6, ['qqq', 'q0q', 'qqq']) }
  const heal = [[
    pray(), pray(null, null, (i) => shine(i, 3)),
    pray((i) => { beams(i, 11, thin); ring(i, 8, 'y') }, null, (i) => shine(i, 4)),
    pray((i) => { beams(i, 11, wide); ring(i, 10.5, 'Y') }, 'Y', (i) => { shine(i, 5); crosses(i, [[-5, 9], [20, 6]]) }),
    pray((i) => { beams(i, 8, thin); ring(i, 11.5, 'y') }, null, (i) => { shine(i, 3); crosses(i, [[-5, 4], [20, 1], [14, -5]]) }),
    pray(null, null, (i) => { cross(i, 19, -3, 'e', 'e'); put(i, -5, 0, 'e'); put(i, 13, -7, 'e'); put(i, 17, 9, 'Y'); put(i, -3, 11, 'Y') }),
  ]]
  return { drain_life, heal }
}

// ---------- archer ----------
function archer(h, front) {
  const F = without(front, (x, y) => (x <= 3 && y >= 6) || (x >= 12 && y >= 10)), B = paint(mirror(F), h.pal, h.back)
  const bow = (i, x, y, pull) => {
    if (pull !== undefined) { line(i, x - 2, y - 5, pull, y, 'm'); line(i, pull, y, x - 2, y + 5, 'm') } else line(i, x - 2, y - 4, x - 2, y + 4, 'm')
    line(i, x, y - 3, x, y + 3, 'g')
    for (const s of [-1, 1]) { put(i, x - 1, y + 4 * s, 'g'); put(i, x - 2, y + 5 * s, 'g') }
  }
  const flatBow = (i, y, dir, pull) => {
    if (pull !== undefined) { line(i, 2, y - 2 * dir, 7, pull, 'm'); line(i, 13, y - 2 * dir, 8, pull, 'm') } else line(i, 2, y - 2 * dir, 13, y - 2 * dir, 'm')
    line(i, 4, y, 11, y, 'g')
    for (const x of [3, 12]) put(i, x, y - dir, 'g')
    for (const x of [2, 13]) put(i, x, y - 2 * dir, 'g')
  }
  const S = { // side poses
    draw: (i) => { bow(i, 16, 10, 8); art(i, 10, 11, ['aaaaa', 'xxx..']); put(i, 15, 11, 'S'); art(i, 3, 10, ['aaaa', '.xx.']); put(i, 7, 10, 'S') },
    loose: (i) => { bow(i, 16, 10); art(i, 10, 11, ['aaaaa', 'xxx..']); put(i, 15, 11, 'S'); art(i, 4, 11, ['aaa', '.xx']); put(i, 3, 11, 'S') },
    rest: (i) => { bow(i, 15, 10); art(i, 8, 11, ['aaaaa', 'xxx..']); put(i, 13, 11, 'S'); art(i, 5, 11, ['aa', 'xa', 'xS']) },
  }
  const D = {
    draw: (i) => { flatBow(i, 14, 1, 10); art(i, 3, 10, ['aa', 'xa', '.x']); art(i, 9, 10, ['Saaa', '.xx.']); put(i, 5, 13, 'S') },
    loose: (i) => { flatBow(i, 13, 1); art(i, 3, 10, ['aa', 'xa', '.x']); art(i, 11, 10, ['aaa', '.xS']); put(i, 5, 13, 'S') },
    rest: (i) => { flatBow(i, 13, 1); art(i, 3, 10, ['aa', 'xa', '.x']); art(i, 11, 10, ['aa', 'ax', 'x.']); put(i, 5, 13, 'S'); put(i, 10, 13, 'S') },
  }
  const U = {
    draw: (i) => { art(i, 2, 9, ['.aa', 'aax', 'xx.']); art(i, 11, 8, ['.aa', 'aax', 'xx.']) },
    loose: (i) => { art(i, 2, 9, ['.aa', 'aax', 'xx.']); art(i, 11, 9, ['aaS', 'xx.']) },
    rest: (i) => { art(i, 3, 10, ['aa', 'xa', 'xx']); art(i, 11, 10, ['aa', 'ax', 'xx']) },
  }
  const upBow = { draw: (i) => flatBow(i, -3, -1, 2), loose: (i) => flatBow(i, -3, -1), rest: (i) => flatBow(i, -2, -1) }
  const st = [body(h, 0), body(h, 1)]
  const build = (poses, fx) => lay(
    view(poses.map((p) => [st[p === 'loose' ? 1 : 0], p === 'draw' ? -1 : 0]), null, poses.map((p, k) => (i) => { S[p](i); fx.right[k]?.(i) })),
    view(poses.map((p) => [p === 'loose' ? low(F) : F]), null, poses.map((p, k) => (i) => { D[p](i); fx.down[k]?.(i) })),
    view(poses.map(() => [B]), poses.map((p, k) => (i) => { upBow[p](i); fx.up[k]?.(i) }), poses.map((p) => U[p])),
  )
  /** Arrow along one axis: tail, shaft, head, plus its trail. */
  const hArrow = (i, x0, x1, y, trail) => { if (trail) { line(i, x0 - trail, y, x0, y, 'D'); line(i, x0 - 1, y, x0, y, 'F') } line(i, x0, y, x1, y, 't'); line(i, x1 - 1, y, x1, y, 'F'); put(i, x1, y, 'P') }
  const vArrow = (i, x, y0, y1, trail) => { const s = Math.sign(y1 - y0); if (trail) { line(i, x, y0 - s * trail, x, y0, 'D'); put(i, x, y0, 'F') } line(i, x, y0, x, y1, 't'); line(i, x, y1 - s, x, y1, 'F'); put(i, x, y1, 'P') }
  const double_arrow = build(['draw', 'loose', 'draw', 'loose', 'rest'], {
    right: [
      (i) => { hArrow(i, 8, 18, 9); hArrow(i, 8, 18, 11) },
      (i) => hArrow(i, 18, 23, 8, 4),
      (i) => { hArrow(i, 8, 18, 10); hArrow(i, 21, 23, 8, 2) },
      (i) => hArrow(i, 18, 23, 11, 4),
      (i) => { put(i, 21, 8, 'D'); put(i, 23, 8, 'F'); put(i, 20, 11, 'D'); put(i, 22, 11, 'F') },
    ],
    down: [
      (i) => { vArrow(i, 6, 10, 15); vArrow(i, 9, 10, 15) },
      (i) => vArrow(i, 6, 13, 15, 3),
      (i) => vArrow(i, 8, 10, 15),
      (i) => vArrow(i, 9, 13, 15, 3),
      (i) => { put(i, 6, 15, 'D'); put(i, 9, 15, 'F') },
    ],
    up: [
      (i) => { vArrow(i, 6, 1, -5); vArrow(i, 9, 1, -5) },
      (i) => vArrow(i, 6, -5, -8, 3),
      (i) => { vArrow(i, 8, 1, -5); put(i, 6, -8, 'D') },
      (i) => vArrow(i, 9, -5, -8, 3),
      (i) => { put(i, 6, -7, 'D'); put(i, 9, -8, 'F') },
    ],
  })
  const BONE = ['B.....B', 'BBnnnBB', 'B.....B'], BONE_V = ['B.B', '.B.', '.n.', '.n.', '.B.', 'B.B']
  /** Heavy arrow with a bone tip. */
  const crack = (i, cx, cy) => { burst(i, cx, cy, 5.5, ['0', '0', 'q', 'B', 'n']) }
  const bones_breaker = build(['draw', 'draw', 'loose', 'loose', 'rest'], {
    right: [
      (i) => { line(i, 8, 10, 17, 10, 't'); art(i, 17, 9, ['BB.', 'BBB', 'BB.']) },
      (i) => { line(i, 8, 10, 17, 10, 'B'); burst(i, 18.5, 10, 3.4, ['0', 'q', 'n']) },
      (i) => { line(i, 11, 9, 19, 9, 'n'); line(i, 9, 10, 20, 10, '0'); line(i, 11, 11, 19, 11, 'n'); art(i, 20, 8, ['B...', 'BBB.', 'BBBB', 'BBB.', 'B...']) },
      (i) => { crack(i, 19, 8); art(i, 14, 1, BONE.map((s) => s.slice(0, 5))); art(i, 21, 12, BONE_V.slice(0, 4)) },
      (i) => { art(i, 17, 13, BONE); put(i, 20, 6, 'n'); put(i, 22, 9, 'B'); put(i, 18, 3, 'n') },
    ],
    down: [
      (i) => { line(i, 7, 10, 7, 13, 't'); art(i, 6, 13, ['BBB', 'BBB', '.B.']) },
      (i) => { line(i, 7, 10, 7, 13, 'B'); burst(i, 7, 13.5, 3.4, ['0', 'q', 'n']) },
      (i) => { line(i, 6, 11, 6, 13, 'n'); line(i, 7, 10, 7, 15, '0'); line(i, 8, 11, 8, 13, 'n'); art(i, 5, 13, ['BBBBB', '.BBB.', '..B..']) },
      (i) => { crack(i, 7, 14); art(i, -4, 11, BONE_V.slice(0, 5)); art(i, 15, 12, BONE.map((s) => s.slice(0, 6))) },
      (i) => { art(i, 13, 13, BONE); art(i, -5, 13, BONE) },
    ],
    up: [
      (i) => { line(i, 7, 1, 7, -4, 't'); art(i, 6, -6, ['.B.', 'BBB', 'BBB']) },
      (i) => { line(i, 7, 1, 7, -4, 'B'); burst(i, 7, -5, 3.4, ['0', 'q', 'n']) },
      (i) => { line(i, 6, -1, 6, -5, 'n'); line(i, 7, 0, 7, -6, '0'); line(i, 8, -1, 8, -5, 'n'); art(i, 5, -8, ['..B..', '.BBB.', 'BBBBB']) },
      (i) => { crack(i, 7, -4); art(i, -4, -6, BONE); art(i, 14, -7, BONE_V) },
      (i) => { art(i, -4, -3, BONE); art(i, 15, -4, BONE_V); put(i, 7, -6, 'n') },
    ],
  })
  return { double_arrow, bones_breaker }
}

const MS = {
  explosion: [100, 80, 110, 110, 90], storm: [110, 80, 80, 120, 90], drain_life: [100, 90, 90, 110, 130],
  heal: [100, 100, 140, 140, 120, 100], double_arrow: [110, 70, 90, 80, 80], bones_breaker: [90, 110, 60, 130, 90],
}
const tile = await sharp(ROOT + 'public/assets/terrains/crypt/floors.png').extract({ left: 0, top: 0, width: 20, height: 20 }).resize(16, 16, { kernel: 'nearest' }).png().toBuffer()
const onFloor = async (w, h, layers, k) => sharp(await sharp({ create: { width: w, height: h, channels: 4, background: '#000' } })
  .composite([{ input: tile, tile: true, gravity: 'northwest' }, ...layers]).png().toBuffer()).resize(w * k, h * k, { kernel: 'nearest' }).png().toBuffer()
for (const [hero, make] of Object.entries({ wizard, priest, archer })) {
  for (const [skill, rows] of Object.entries(await make(HEROES[hero], await original(hero)))) {
    const n = rows[0].length, [sw, sh] = [W * n, H * rows.length], buf = Buffer.alloc(sw * sh * 4)
    rows.forEach((fs, r) => fs.forEach((img, f) => img.forEach((l, y) => l.forEach((p, x) => { if (p) buf.set(p, ((r * H + y) * sw + f * W + x) * 4) }))))
    const png = await sharp(buf, { raw: { width: sw, height: sh, channels: 4 } }).png().toBuffer()
    await sharp(png).toFile(`${ROOT}public/assets/heroes/${hero}_${skill}.png`)
    await sharp(await onFloor(sw, sh, [{ input: png }], 6)).toFile(`${OUT}${hero}_${skill}_x6.png`)
    const frames = []
    for (let f = 0; f <= n; f++) {
      const layers = []
      for (let r = 0; r < rows.length; r++) layers.push(f === n
        ? { input: await sharp(`${ROOT}public/assets/heroes/${hero}_walk.png`).extract({ left: 0, top: r * 16, width: 16, height: 16 }).toBuffer(), left: r * W + 8, top: 8 }
        : { input: await sharp(png).extract({ left: f * W, top: r * H, width: W, height: H }).toBuffer(), left: r * W, top: 0 })
      frames.push(await onFloor(W * rows.length, H, layers, 7))
    }
    await sharp(frames, { join: { animated: true } }).gif({ delay: [...MS[skill], 700], loop: 0 }).toFile(`${OUT}${hero}_${skill}_preview.gif`)
  }
}
console.log('ok')
