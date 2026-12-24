// Second version of the swamp monsters, modelled in 3D and rendered with splat3d.mjs; too pre-rendered next to the rest, so it is not
// used in the game and is kept only to compare in the bestiary. Writes `<Image>V2.gif` (idle), `_turn.png`, `_attack.png`, `_death.gif`
// and `portraits/<Image>V2.png`.
//   node tools/sprites/gen-swamp-3d.mjs [Image...] && npm run assets
import { join } from 'node:path'
import { isMain, ROOT, sharp } from './env.mjs'
import {
  add, ap, ball, camOf, cells, clamp, cross, dot, ell, fbm, fit, gif, glow, hash, mix, mixc, mulc, norm, png, render, rgb, rgbPng, rot, scl, sheet, smooth, sub, tube, vnoise, xform,
} from './splat3d.mjs'

const PITCH = 0.55
const VIEWS = { down: 0, left: -Math.PI / 2, right: Math.PI / 2, up: Math.PI }
const TAU = Math.PI * 2

// --- helpers ------------------------------------------------------------------------------------------------------------------------
/** `p` turned by `ang` about `axis` through `pivot`. */
function turn(p, pivot, axis, ang) {
  const k = norm(axis), v = sub(p, pivot), c = Math.cos(ang), s = Math.sin(ang)
  return add(pivot, add(add(scl(v, c), scl(cross(k, v), s)), scl(k, dot(k, v) * (1 - c))))
}
const turnPts = (pts, pivot, axis, ang) => pts.map((q) => [...turn(q, pivot, axis, ang), q[3]])
/** A frame looking along `dir`: right, up, forward. */
function basis(dir) {
  const f = norm(dir), r = norm(cross([0, 1, 0], f)), u = cross(f, r)
  return { f, r, u, at: (o, x, y, z) => add(o, add(add(scl(r, x), scl(u, y)), scl(f, z))) }
}

/** Scaled hide: back / flank / belly by how much the surface faces up its tube, cut into small domed scales. */
function scaly({ back, side, belly, size = 0.8, spec = 0.3, gloss = 22, specC, pattern, seed = 0, mottle = 0.4 }) {
  const [B, Sd, V] = [back, side, belly].map(rgb)
  return (x) => {
    const s = x.side
    const c = s >= 0 ? mixc(Sd, B, smooth(0.05, 0.85, s)) : mixc(Sd, V, smooth(-0.2, -0.8, s))
    const cl = cells(x.U / size, x.V / size, seed), edge = smooth(0, 0.3, cl.d2 - cl.d1)
    const k = (0.55 + 0.45 * edge) * (0.84 + 0.32 * (1 - cl.d1)) * (0.88 + 0.24 * cl.id) * (1 - mottle / 2 + mottle * fbm(x.U * 0.3, x.V * 0.3, seed))
    const o = { c: mulc(c, k), spec: spec * (0.35 + 0.65 * edge), gloss, specC }
    return pattern ? pattern(x, o, cl) ?? o : o
  }
}

// --- the monsters -------------------------------------------------------------------------------------------------------------------
const SWAMP = {}

// Scaled Serpent: a swamp anaconda, blue so dark it reads black, coiled twice with its neck raised in an S.
{
  const SPOT = rgb('020308'), OCELLUS = rgb('24343c')
  const spots = (x, o) => {
    if (x.a === undefined) return o
    const P = 3.3
    for (const [a0, off] of [[0.6, 0], [-0.6, P / 2]]) {
      const du = (((x.U + off) % P) + P) % P - P / 2, d = Math.hypot(du / 1.25, ((x.a - a0) * x.rMax) / 0.9)
      if (d < 1) o.c = mixc(o.c, SPOT, 0.92 * smooth(1, 0.7, d))
    }
    for (const [a0, off] of [[1.8, P / 4], [-1.8, (3 * P) / 4]]) {
      const du = (((x.U + off) % P) + P) % P - P / 2, d = Math.hypot(du / 0.9, ((x.a - a0) * x.rMax) / 0.75)
      if (d < 1) o.c = d > 0.55 ? mixc(o.c, SPOT, 0.85) : mixc(o.c, OCELLUS, 0.6)
    }
    if (x.side < -0.55) o.c = mulc(o.c, 0.72 + 0.28 * smooth(0, 0.18, (((x.U / 0.7) % 1) + 1) % 1))
    return o
  }
  const BODY = scaly({ back: '0e1c44', side: '1d3a78', belly: '26304a', size: 0.62, spec: 0.6, gloss: 26, specC: [0.42, 0.6, 1], pattern: spots, seed: 3 })
  const HEAD = scaly({ back: '0d1a40', side: '1e3a78', belly: '3a4258', size: 0.45, spec: 0.6, gloss: 30, specC: [0.42, 0.6, 1], seed: 5,
    pattern: (x, o) => { if (x.u > 0.25 && x.u < 0.75 && Math.abs(x.side - 0.05) < 0.22 && Math.abs(x.across) > 0.6) o.c = mulc(o.c, 0.35); return o } })
  const MOUTH = () => ({ c: rgb('5a0c14'), spec: 0.5, gloss: 30 })

  const scene = ({ t = 0, atk, die = 0 }) => {
    const ph = TAU * t, sw = Math.sin(ph)
    const body = []
    for (let i = 0; i <= 28; i++) {
      const u = i / 28, a = 0.3 * Math.PI + u * 3.2 * Math.PI, R = mix(8.4, 4.6, u) * (1 + 0.015 * sw), r = mix(0.4, 2.55, smooth(0, 0.42, u)) * (1 + 0.025 * sw)
      body.push([R * Math.cos(a), r + smooth(0.45, 1, u) * 3.0, R * Math.sin(a), r])
    }
    let lift = [[-1.4, 8.5, -5.2, 2.45], [-1.0, 12.2, -4.0, 2.3], [1.2, 15.2, -2.4, 2.15], [0.7, 17.8, -0.6, 2.0], [0, 19.2, 1.0, 1.9]]
    lift = lift.map(([x, y, z, r], j) => { const f = (j + 1) / 5; return [x + sw * 0.8 * f, y + Math.cos(ph) * 0.25 * f, z + Math.cos(ph) * 0.35 * f, r] })
    let jaw = 0, nod = 0.42
    if (atk === 0) { lift = lift.map(([x, y, z, r], j) => { const f = (j + 1) / 5; return [x, y + 0.8 * f, z - 1.8 * f * f, r] }); jaw = 0.35; nod = -0.1 }
    if (atk === 1) { lift = lift.map(([x, y, z, r], j) => { const f = (j + 1) / 5; return [x * 0.5, y - 4 * f * f, z + 5.5 * Math.pow(f, 1.5), r] }); jaw = 1.0; nod = 0.55 }
    if (atk === 2) { lift = lift.map(([x, y, z, r], j) => { const f = (j + 1) / 5; return [x, y - 1.2 * f * f, z + 1.8 * f, r] }); nod = 0.35 }
    if (die) {
      const lying = [[-1.5, 6.4, -4.2], [-0.4, 6.0, -1.0], [1.2, 4.6, 2.4], [0.8, 2.9, 5.6], [0, 1.6, 8.6]]
      const k = smooth(0, 0.75, die)
      lift = lift.map((q, j) => [...lerpP(q, lying[j], k), q[3]])
      nod = mix(nod, 0.2, k); jaw = die > 0.3 ? 0.45 * smooth(0.3, 0.6, die) : 0
    }
    const N = lift.at(-1), prev = lift.at(-2)
    const B = basis(norm(add(scl(norm(sub(N, prev)), 0.35), [0, -0.25 - nod, 1])))
    const hinge = B.at(N, 0, -0.2, 0.6)
    const head = turnPts([[...B.at(N, 0, 0, -0.6), 1.8], [...B.at(N, 0, 0.15, 1.3), 2.15], [...B.at(N, 0, 0.05, 3.0), 1.7], [...B.at(N, 0, -0.15, 4.4), 0.9]], hinge, B.r, -jaw * 0.45)
    const lower = turnPts([[...B.at(N, 0, -0.7, 0.6), 1.45], [...B.at(N, 0, -0.9, 2.5), 1.2], [...B.at(N, 0, -0.9, 4.0), 0.65]], hinge, B.r, jaw * 0.55)
    const eye = (s) => turn(B.at(N, s * 1.25, 0.95, 2.3), hinge, B.r, -jaw * 0.45)
    const sc = [
      tube([...body, ...lift], BODY, { fy: 0.94 }),
      tube(head, HEAD, { fy: 0.66, fx: 1.05 }),
      tube(lower, HEAD, { fy: 0.5 }),
      ball(B.at(N, 0, -0.45, 1.9), 0.95, MOUTH),
      glow(eye(1), 'd89a28', 0.9, { halo: 0.12, hot: 0.2 }), glow(eye(-1), 'd89a28', 0.9, { halo: 0.12, hot: 0.2 }),
    ]
    if (die > 0.5) { sc.pop(); sc.pop() }
    if (jaw > 0.6) for (const s of [-1, 1]) sc.push(glow(turn(B.at(N, s * 0.6, -0.5, 3.2), hinge, B.r, -jaw * 0.45), 'e8e0cc', 0.7, { halo: 0 }))
    if (!atk && !die && (t === 4 / 8 || t === 5 / 8)) {
      const tip = B.at(N, 0, -0.25, 4.6)
      sc.push(glow(tip, 'b01828', 0.9, { free: true, halo: 0, hot: 0 }))
      if (t === 5 / 8) for (const s of [-1, 1]) sc.push(glow(B.at(N, s * 0.55, -0.35, 5.5), 'b01828', 0.8, { free: true, halo: 0, hot: 0 }))
    }
    return sc
  }
  SWAMP.ScaledSerpent = {
    size: [26, 28], idle: [160, 130, 120, 120, 110, 110, 130, 160], scene, grade: { gain: 1.25 }, pool: '06091a',
    portrait: { focus: [0, 18.2, 2.6], scale: 2.6, yaw: 0.45, pitch: 0.2, bg: ['16243a', '02040a'] },
  }
}

// Tar Cobra: a giant black cobra reared over a pool of its own tar, hood spread, red bands and markings, tar dripping off it.
{
  const RED = rgb('b01010')
  const BODY = scaly({ back: '0d0c0f', side: '17151a', belly: '241418', size: 0.55, spec: 0.85, gloss: 40, specC: [1, 0.78, 0.62], seed: 7, mottle: 0.25,
    pattern: (x, o, cl) => {
      if (cl.id > 0.86) o.c = mixc(o.c, rgb('5a0606'), 0.75 * smooth(0.3, 0, cl.d1))
      if (x.side < -0.4) {
        o.c = mulc(o.c, 0.7 + 0.3 * smooth(0, 0.2, (((x.U / 0.7) % 1) + 1) % 1))
        if ((((x.U % 4.4) + 4.4) % 4.4) < 1.2) o.c = mixc(o.c, RED, 0.85)
      }
      return o
    } })
  const HOOD = (x) => {
    const d = x.ld, cl = cells(x.U / 0.5, x.V / 0.5, 9), edge = smooth(0, 0.3, cl.d2 - cl.d1)
    let c = mulc(rgb(d[2] > 0 ? '544246' : '100e12'), (0.55 + 0.45 * edge) * (0.85 + 0.3 * cl.id))
    if (d[2] > 0) {
      c = mulc(c, 0.75 + 0.25 * smooth(0, 0.15, (((x.lp[1] / 0.8) % 1) + 1) % 1))
      for (const s of [-1, 1]) { const m = Math.hypot((d[0] - s * 0.48) / 0.24, (d[1] - 0.28) / 0.34); if (m < 1) c = mixc(c, m > 0.62 ? rgb('1a0204') : RED, 0.95) }
      if (Math.abs(d[1] + 0.3) < 0.09 || Math.abs(d[1] + 0.6) < 0.07) c = mixc(c, RED, 0.8)
    } else {
      const m = Math.min(...[-1, 1].map((s) => Math.hypot((d[0] - s * 0.28) / 0.2, (d[1] - 0.15) / 0.22)))
      if (m < 1 && m > 0.55) c = mixc(c, RED, 0.8)
    }
    return { c, spec: 0.8 * (0.4 + 0.6 * edge), gloss: 40, specC: [1, 0.78, 0.62] }
  }
  const TAR = () => ({ c: rgb('060507'), spec: 1.1, gloss: 70, specC: [1, 0.8, 0.65], noGround: true })
  const POOL = (x) => ({ c: mulc(rgb('0e0a0b'), 0.8 + 0.4 * fbm(x.lp[0] * 0.5, x.lp[2] * 0.5, 2)), spec: 0.35, gloss: 25, specC: [0.9, 0.45, 0.35], noGround: true, rim: 0 })
  const MOUTH = () => ({ c: rgb('7a0a10'), spec: 0.6, gloss: 30, em: [0.08, 0, 0] })

  const scene = ({ t = 0, atk, die = 0 }) => {
    const ph = TAU * t, sw = Math.sin(ph)
    const body = []
    for (let i = 0; i <= 22; i++) {
      const u = i / 22, a = -Math.PI + u * 2.5 * Math.PI, R = mix(7.0, 4.6, u), r = mix(0.35, 2.3, smooth(0, 0.5, u)) * (1 + 0.02 * sw)
      body.push([R * Math.cos(a), r, R * Math.sin(a), r])
    }
    let lift = [[0, 3.6, -4.7, 2.25], [0, 7, -4.2, 2.1], [0.2, 10.5, -3.2, 2.0], [0, 14, -2.2, 1.9], [0, 17.4, -1.4, 1.8], [0, 20.6, 0.2, 1.6]]
    lift = lift.map(([x, y, z, r], j) => { const f = j / 5; return [x + sw * 0.6 * f * f, y + Math.cos(ph) * 0.2 * f, z, r] })
    let jaw = 0, nod = 0.3, flare = 1 + 0.05 * Math.sin(ph), fx = []
    const along = (k, fn) => lift.map(([x, y, z, r], j) => { const f = j / 5; return [...fn(x, y, z, f), r] })
    if (atk === 0) { lift = along(0, (x, y, z, f) => [x, y + 0.8 * f, z - 1.8 * f * f]); jaw = 0.5; nod = 0; flare = 1.18 }
    if (atk === 1) { lift = along(0, (x, y, z, f) => [x * 0.3, y - 2.2 * f * f, z + 3.6 * Math.pow(f, 1.5)]); jaw = 1.0; nod = 0.35; flare = 1.12 }
    if (atk === 2) { lift = along(0, (x, y, z, f) => [x, y - 0.6 * f * f, z + 1.2 * f]); jaw = 0.2; nod = 0.3 }
    if (die) {
      const k = smooth(0.05, 0.8, die), lying = [[0, 3.6, -4.7], [0.4, 5.6, -2.6], [1.0, 5.2, 0.6], [0.6, 3.6, 3.6], [0, 2.2, 6.4], [-0.4, 1.4, 9.0]]
      lift = lift.map((q, j) => [...lerpP(q, lying[j], k), q[3]]); flare = mix(flare, 0.45, k); nod = mix(nod, 0.1, k)
    }
    const N = lift.at(-1), B = basis([0, -0.3 - nod, 1]), hinge = B.at(N, 0, -0.2, 0.5)
    const head = turnPts([[...B.at(N, 0, 0, -0.5), 1.55], [...B.at(N, 0, 0.12, 1.0), 1.8], [...B.at(N, 0, 0.05, 2.4), 1.45], [...B.at(N, 0, -0.1, 3.5), 0.8]], hinge, B.r, -jaw * 0.4)
    const lower = turnPts([[...B.at(N, 0, -0.6, 0.5), 1.25], [...B.at(N, 0, -0.75, 2.1), 1.0], [...B.at(N, 0, -0.75, 3.2), 0.55]], hinge, B.r, jaw * 0.6)
    const eye = (s) => turn(B.at(N, s * 1.08, 0.78, 1.8), hinge, B.r, -jaw * 0.4)
    const hc = lerpP(lift[3], lift[4], 0.3), lean = Math.atan2(lift[4][2] - lift[2][2], lift[4][1] - lift[2][1])
    const drip = ((t * 2) % 1), sc = [
      ell([0, 0.06, -0.8], [7.0 * (1 + 0.3 * smooth(0.3, 1, die)), 0.1, 6.0 * (1 + 0.3 * smooth(0.3, 1, die))], POOL, { wobble: (d) => 1 + 0.1 * Math.sin(Math.atan2(d[2], d[0]) * 3 + 1) }),
      tube([...body, ...lift], BODY, { fy: 0.92 }),
      ell([hc[0], hc[1] - 1.4, hc[2] - 0.25], [4.4 * flare, 6.2 * mix(1, 0.7, die), 0.6], HOOD, { rot: [0, -lean * 0.8, 0], wobble: (d) => 1 + 0.32 * Math.max(0, d[1]) * Math.abs(d[0]) - 0.12 * Math.max(0, -d[1]) }),
      tube(head, BODY, { fy: 0.66 }),
      tube(lower, BODY, { fy: 0.5 }),
      ball(B.at(N, 0, -0.45, 1.6), 0.9, MOUTH),
    ]
    if (die < 0.55) sc.push(glow(eye(1), 'ff2a12', 0.95, { halo: 0.25, hot: 0.45 }), glow(eye(-1), 'ff2a12', 0.95, { halo: 0.25, hot: 0.45 }))
    if (jaw > 0.6) for (const s of [-1, 1]) sc.push(glow(turn(B.at(N, s * 0.55, -0.45, 2.9), hinge, B.r, -jaw * 0.4), 'e8e0cc', 0.6, { halo: 0 }))
    if (!die) for (const s of [-1, 1]) {
      const x0 = hc[0] + s * 2.7, y0 = hc[1] - 3.6, z0 = hc[2] - 0.3, L = 0.9 + 1.4 * (s > 0 ? drip : (drip + 0.5) % 1)
      sc.push(tube([[x0, y0 + 0.6, z0, 0.42], [x0, y0 - L * 0.5, z0 + 0.05, 0.26], [x0, y0 - L, z0 + 0.1, 0.2]], TAR), ball([x0, y0 - L - 0.15, z0 + 0.1], 0.38, TAR))
    }
    if (atk === 1 || atk === 2) {
      const tip = B.at(N, 0, -0.3, 4.2), F = B.f
      const blobs = atk === 1 ? [[2.2, 0.75], [4.4, 0.6], [6.4, 0.45]] : [[8, 0.5], [9.6, 0.35]]
      for (const [d, r] of blobs) { const p = add(tip, add(scl(F, d), [0, -(atk === 2 ? 1.5 : 0.25) * d * 0.25, 0])); sc.push(ball(p, r, TAR), glow(add(p, [0.2, 0.25, 0.4]), 'ff3a14', 0.6, { free: true, halo: 0, hot: 0.5 })) }
    }
    if (!atk && !die && (t === 3 / 8 || t === 4 / 8)) sc.push(glow(B.at(N, 0, -0.25, 4.1), 'c01020', 0.8, { free: true, halo: 0, hot: 0 }))
    return sc
  }
  SWAMP.TarCobra = {
    size: [26, 32], idle: [150, 120, 110, 110, 110, 110, 120, 150], scene, grade: { gain: 1.45, contrast: 1.15 },
    portrait: { focus: [0, 18.8, 0.6], scale: 1.75, yaw: 0.3, pitch: 0.15, bg: ['3c0c0a', '050304'] },
  }
}

// Malign Crocodile: a heavy swamp crocodile with moss on its armoured back, red eyes and a jaw full of yellowed teeth.
{
  const HIDE = scaly({ back: '282c14', side: '42461f', belly: '8a8462', size: 0.95, spec: 0.35, gloss: 18, seed: 11, mottle: 0.6,
    pattern: (x, o, cl) => {
      if (x.a === undefined) return o
      const band = smooth(0.4, 0.7, Math.sin(x.U * 1.2 + 0.5) * 0.5 + 0.5) * smooth(-0.3, 0.4, x.side)
      o.c = mulc(o.c, 1 - 0.45 * band)
      const moss = smooth(0.55, 0.68, fbm(x.U * 0.45, x.V * 0.45, 4)) * smooth(0.35, 0.85, x.side)
      if (moss > 0) { o.c = mixc(o.c, mulc(rgb('3a5814'), 0.75 + 0.5 * cl.id), moss * 0.85); o.spec *= 1 - moss }
      if (x.side > 0.3) o.shade = 0.72 + 0.5 * (1 - cl.d1)
      if (x.side < -0.5) { const gu = (((x.U / 0.8) % 1) + 1) % 1, gv = (((x.V / 0.8) % 1) + 1) % 1; o.c = mulc(o.c, 0.75 + 0.25 * smooth(0, 0.12, Math.min(gu, gv))) }
      return o
    } })
  const MOUTH = () => ({ c: rgb('6a1a18'), spec: 0.6, gloss: 30 })
  const BLOOD = () => ({ c: rgb('5a0606'), spec: 0.9, gloss: 50, noGround: true })
  const POOL = (x) => ({ c: mulc(rgb('3a0404'), 0.8 + 0.4 * fbm(x.lp[0] * 0.6, x.lp[2] * 0.6, 3)), spec: 0.8, gloss: 40, noGround: true, rim: 0 })
  const spine = [[-8.6, 0.8, -7.6, 0.35], [-6.8, 1.1, -10.0, 0.9], [-3.6, 1.6, -10.4, 1.55], [-0.8, 2.3, -7.6, 2.3], [0, 3.0, -3.0, 3.0], [0, 3.2, 0.5, 3.25], [0, 3.1, 3.5, 2.8], [0, 3.0, 5.6, 2.3]]
  const at = (z) => { for (let i = 0; i < spine.length - 1; i++) if (z <= spine[i + 1][2]) { const t = (z - spine[i][2]) / (spine[i + 1][2] - spine[i][2]); return spine[i].map((v, k) => mix(v, spine[i + 1][k], t)) } return spine.at(-1) }

  const scene = ({ t = 0, atk, die = 0 }) => {
    const ph = TAU * t, sw = Math.sin(ph)
    let jaw = 0.1 * Math.max(0, sw), raise = 0, dz = 0
    if (atk === 0) { jaw = 0.75; raise = 0.28; dz = -0.8 }
    if (atk === 1) { jaw = 0.04; raise = -0.05; dz = 3 }
    if (atk === 2) { jaw = 0.25; raise = 0.05; dz = 1.2 }
    if (die) jaw = 0.5 * smooth(0.2, 0.6, die)
    const body = spine.map(([x, y, z, r], j) => { const tail = Math.max(0, 1 - j / 4); return [x + Math.sin(ph - j * 0.7) * 0.9 * tail, y, z, r * (1 + (j > 3 ? 0.025 * sw : 0))] })
    const hingeH = [0, 3.0, 5.0], X = [1, 0, 0]
    const hd = (pts, extra) => turnPts(pts, hingeH, X, -raise + extra)
    const upper = hd([[0, 3.35, 5.2, 2.5], [0, 3.2, 7.0, 2.15], [0, 2.95, 9.2, 1.65], [0, 2.8, 11.2, 1.3], [0, 2.75, 12.3, 1.0]], -jaw * 0.25)
    const lower = hd(turnPts([[0, 2.2, 5.6, 2.15], [0, 2.0, 8.0, 1.6], [0, 1.9, 10.5, 1.2], [0, 1.9, 12.0, 0.85]], [0, 2.4, 5.4], X, jaw), 0)
    const H = (p) => turn(turn(p, hingeH, X, -raise), hingeH, X, -jaw * 0.25)
    const sc = [
      tube(body, HIDE, { fy: 0.62 }),
      tube(upper, HIDE, { fy: 0.5, fx: 1.05 }),
      tube(lower, HIDE, { fy: 0.42 }),
      ell(H([0, 2.3, 8.6]), [1.15, 0.45, 3.0], MOUTH),
      ball(H([0, 3.3, 12.0]), 0.5, HIDE),
    ]
    for (const s of [-1, 1]) {
      sc.push(ball(H([s * 1.05, 4.3, 6.4]), 0.7, HIDE))
      if (die < 0.3) sc.push(glow(H([s * 1.08, 4.7, 6.85]), 'ff3010', 0.85, { halo: 0.2, hot: 0.4 }))
      for (let z = 6.6; z < 11.9; z += 1.05) {
        const r = mix(2.15, 1.0, clamp((z - 7) / 5.3)) * 1.02
        sc.push(glow(H([s * r, 2.42, z]), 'c4b894', 0.55, { halo: 0, hot: 0 }))
      }
      const ff = Math.sin(ph + s) * 0.15
      sc.push(tube([[s * 2.4, 2.6, 3.6, 1.0], [s * 3.7, 1.7 + ff, 4.2, 0.8], [s * 3.9, 0.45, 5.4, 0.6]], HIDE))
      sc.push(ell([s * 4.0, 0.3, 5.8], [0.8, 0.3, 1.0], HIDE))
      sc.push(tube([[s * 2.5, 2.6, -3.6, 1.3], [s * 4.1, 2.3, -3.2, 1.0], [s * 4.3, 0.45, -2.0, 0.7]], HIDE))
      sc.push(ell([s * 4.4, 0.3, -1.6], [0.9, 0.3, 1.15], HIDE))
    }
    for (let z = -7.5; z <= 4; z += 1.5) {
      const [x, y, , r] = at(z), top = y + r * 0.62, tail = z < -6
      for (const s of tail ? [0] : [-1, 1]) sc.push(tube([[x + s * r * 0.38, top - 0.25, z, 0.45], [x + s * r * 0.38, top + (tail ? 0.75 : 0.5), z - 0.3, 0]], HIDE, { caps: false }))
    }
    let out = xform(sc, rot(), [0, 0, 0], [0, 0, dz])
    if (atk === 1) for (const [x, y, z, r] of [[1.5, 3.6, 14.5, 0.45], [-1.2, 4.2, 14, 0.35], [0.3, 4.8, 15.2, 0.3]]) out.push(ball([x, y, z + 0.5], r, BLOOD), glow([x, y + 0.2, z + 0.9], '9a0808', 0.5, { free: true, halo: 0 }))
    if (atk === 2) for (const [x, z] of [[1.6, 15], [-1.4, 14.5], [0.4, 16]]) out.push(ball([x, 0.4, z], 0.35, BLOOD))
    if (die) {
      const k = smooth(0.1, 0.7, die)
      out = xform(out, rot([0, 0, Math.PI * k]), [0, 2.6, 0], [0, 0.6 * k, 0])
      if (die > 0.4) out.unshift(ell([0, 0.05, -1], [5.5 * smooth(0.4, 1, die), 0.1, 9 * smooth(0.4, 1, die)], POOL, { wobble: (d) => 1 + 0.12 * Math.sin(Math.atan2(d[2], d[0]) * 4) }))
    }
    return out
  }
  SWAMP.MalignCrocodile = {
    size: [30, 24], idle: [320, 200, 160, 160, 200, 320], scene, grade: { gain: 1.3 }, pitch: 0.8,
    portrait: { focus: [0, 3.6, 8.6], scale: 1.45, yaw: 0.65, pitch: 0.35, bg: ['2c3418', '05060a'] },
  }
}

// Basilisk of Darkness: a crowned serpent-lizard on four legs, neck raised, violet light pulsing in its veins and eyes.
{
  const STONE = rgb('5e5a54')
  const skinOf = (stone, pulse) => scaly({ back: '160a22', side: '2c1844', belly: '3e2c38', size: 0.7, spec: 0.45 * (1 - stone), gloss: 26, specC: [0.75, 0.55, 1], seed: 13,
    pattern: (x, o, cl) => {
      const v = Math.abs(fbm(x.U * 0.55, x.V * 0.55, 9) - 0.5)
      if (v < 0.035 && !stone) o.em = [0.3 * pulse * (1 - v / 0.035), 0.05 * pulse, 0.5 * pulse * (1 - v / 0.035)]
      if (stone) { o.c = mixc(o.c, mulc(STONE, 0.7 + 0.5 * cl.id), stone); if (stone > 0.6 && cl.d2 - cl.d1 < 0.06) o.c = mulc(o.c, 0.4) }
      return o
    } })
  const boneOf = (stone) => (x) => ({ c: mixc(mixc(rgb('3e3446'), rgb('b0a29a'), x.u ?? 0.5), STONE, stone * 0.7), spec: 0.3, gloss: 15 })
  const MOUTH = () => ({ c: rgb('3a0c3a'), spec: 0.5, gloss: 30, em: [0.1, 0, 0.15] })

  const scene = ({ t = 0, atk, die = 0 }) => {
    const ph = TAU * t, sw = Math.sin(ph), pulse = 0.6 + 0.4 * Math.sin(ph * 2)
    const stone = smooth(0.05, 0.55, die), SKIN = skinOf(stone, pulse), BONE = boneOf(stone)
    let neck = [[0, 5.6, 3.4, 2.0], [0, 8.4, 3.6, 1.75], [0, 10.8, 2.6, 1.6], [0, 12.4, 3.0, 1.5]]
    neck = neck.map(([x, y, z, r], j) => { const f = (j + 1) / 4; return [x + sw * 0.5 * f, y, z + Math.cos(ph) * 0.3 * f, r] })
    let nod = 0.45, eyeK = 1 + 0.2 * pulse, jaw = 0
    if (atk === 0) { neck = neck.map(([x, y, z, r], j) => { const f = (j + 1) / 4; return [x, y + 0.7 * f, z - 1.3 * f, r] }); nod = 0.25; eyeK = 1.8; jaw = 0.3 }
    if (atk === 1) { neck = neck.map(([x, y, z, r], j) => { const f = (j + 1) / 4; return [x * 0.3, y - 0.6 * f, z + 1.4 * f, r] }); nod = 0.4; eyeK = 1.7; jaw = 0.7 }
    if (atk === 2) { nod = 0.42; eyeK = 1.3 }
    if (die) neck = neck.map(([x, y, z, r], j) => { const f = (j + 1) / 4, k = smooth(0, 0.5, die); return [x, y - 1.4 * f * k, z + 0.6 * f * k, r] })
    const tail = [[4.5, 0.9, 4.0, 0.35], [6.2, 1.1, 0.5, 0.8], [5.2, 1.5, -3.6, 1.3], [2.4, 2.1, -5.6, 1.85]].map(([x, y, z, r], j) => [x + (j < 2 && !die ? Math.sin(ph * 2 - j) * 0.4 : 0), y, z, r])
    const body = [...tail, [0, 2.8, -4.0, 2.4], [0, 3.3, -0.8, 2.75], [0, 3.7, 1.8, 2.6], ...neck]
    const N = neck.at(-1), B = basis([0, -0.4 - nod, 1]), hinge = B.at(N, 0, -0.2, 0.5)
    const skull = turnPts([[...B.at(N, 0, 0, -0.4), 1.55], [...B.at(N, 0, 0.2, 1.0), 1.75], [...B.at(N, 0, 0.05, 2.4), 1.3], [...B.at(N, 0, -0.1, 3.6), 0.8]], hinge, B.r, -jaw * 0.35)
    const lower = turnPts([[...B.at(N, 0, -0.6, 0.5), 1.2], [...B.at(N, 0, -0.75, 2.1), 0.95], [...B.at(N, 0, -0.75, 3.3), 0.5]], hinge, B.r, jaw * 0.6)
    const H = (x, y, z) => turn(B.at(N, x, y, z), hinge, B.r, -jaw * 0.35)
    const sc = [tube(body, SKIN, { fy: 0.78 }), tube(skull, SKIN, { fy: 0.72 }), tube(lower, SKIN, { fy: 0.5 }), ball(B.at(N, 0, -0.45, 1.8), 0.85, MOUTH)]
    for (let k = -3; k <= 3; k++) {
      const a = k * 0.45, base = H(Math.sin(a) * 1.25, 0.75 + Math.cos(a) * 0.45, 0.2 - Math.abs(k) * 0.12), L = k === 0 ? 3.4 : 2.9 - Math.abs(k) * 0.35
      const d = norm(add(add(scl(B.u, 1), scl(B.r, Math.sin(a) * 0.9)), scl(B.f, -0.55)))
      sc.push(tube([[...base, 0.55], [...add(base, scl(d, L * 0.55)), 0.32], [...add(base, scl(d, L)), 0]], BONE, { caps: false }))
    }
    for (const [x, y, z, s] of [[0, 4.6, 1.6, 1.0], [0, 4.4, -0.8, 1.3], [0, 4.0, -3.2, 1.1], [0.6, 3.2, -5.4, 0.9], [0, 7.4, 2.8, 0.8], [0, 10, 1.8, 0.7]]) {
      sc.push(tube([[x, y - 0.3, z, 0.42], [x, y + s, z - 0.6, 0]], BONE, { caps: false }))
    }
    for (const s of [-1, 1]) {
      sc.push(tube([[s * 2.4, 3.0, 2.2, 1.05], [s * 3.9, 1.8, 2.8, 0.85], [s * 4.1, 0.4, 3.9, 0.6]], SKIN), ell([s * 4.2, 0.3, 4.3], [0.75, 0.3, 0.95], SKIN))
      sc.push(tube([[s * 2.5, 2.8, -2.8, 1.25], [s * 4.3, 2.4, -2.6, 0.95], [s * 4.4, 0.4, -1.4, 0.65]], SKIN), ell([s * 4.5, 0.3, -1.0], [0.8, 0.3, 1.0], SKIN))
      if (stone < 0.7) sc.push(glow(H(s * 1.02, 0.72, 1.9), 'c858ff', 0.9 * eyeK * (1 - stone), { halo: 0.3, hot: 0.55 }))
    }
    if (atk === 1 || atk === 2) {
      const from = H(0, 0.6, 2.4)
      for (let d = 1.5; d < 13; d += 0.8) {
        const k = d / 13, p = add(from, scl(B.f, d))
        if (atk === 2 && hash(d) < 0.45) continue
        sc.push(glow(p, mixc(rgb('d070ff'), rgb('5a10a0'), k), (atk === 1 ? 1.6 : 1.0) * (1 - k * 0.5), { free: true, halo: 0, hot: atk === 1 ? 0.6 * (1 - k) : 0.2, alpha: atk === 1 ? 1 : 0.6 }))
      }
    }
    if (die > 0.6) for (const [x, z, r] of [[-3, 3, 0.7], [3.4, 1, 0.6], [-1.5, -3, 0.8], [2, 4.5, 0.5], [4.6, -2, 0.55]]) sc.push(ball([x, r * 0.8, z], r * smooth(0.6, 1, die), BONE))
    return sc
  }
  SWAMP.DarkBasilisk = {
    size: [26, 24], idle: [260, 160, 140, 140, 160, 260], scene, grade: { gain: 1.4 }, pitch: 0.7,
    death: [{ d: 0, flash: 0.35 }, { d: 0.2 }, { d: 0.4 }, { d: 0.6 }, { d: 0.8 }, { d: 1, gone: 0.3 }, { d: 1, gone: 0.6 }, { d: 1, gone: 0.88 }],
    portrait: { focus: [0, 13.0, 4.6], scale: 1.8, yaw: 0.45, pitch: 0.2, bg: ['2c1044', '05030a'] },
  }
}

// Lizardman: a hunched reptile warrior with a crest of spines, banded limbs, a maroon vest and a steel-tipped spear.
{
  const SKIN = scaly({ back: '4a5a1c', side: '6e7a2c', belly: 'aaa458', size: 0.55, spec: 0.3, gloss: 16, seed: 17 })
  const LIMB = (x) => { const o = SKIN(x); if (Math.sin(x.U * 2.3) > 0.15) o.c = mixc(o.c, mulc(rgb('1c3414'), 0.9 + 0.2 * hash(Math.floor(x.U * 2))), 0.75); return o }
  const VEST = (x) => {
    if (x.side < -0.6 || x.u > 0.84) return SKIN({ ...x, side: x.side < -0.6 ? -1 : 0.3 })
    let c = mulc(rgb('5e1a1c'), 0.7 + 0.5 * fbm(x.U * 1.4, x.V * 1.4, 21))
    if (x.side < -0.45 || x.u < 0.1) c = mulc(c, 0.6)
    return { c, spec: 0.12, gloss: 10 }
  }
  const CREST = (x) => ({ c: mixc(rgb('2a2c12'), rgb('a89058'), x.u ?? 0.5), spec: 0.2, gloss: 12 })
  const WOOD = (x) => ({ c: mulc(rgb('5a3a1c'), 0.7 + 0.5 * vnoise(x.U * 3, x.a ?? 0, 2)), spec: 0.15, gloss: 10 })
  const STEEL = (x) => ({ c: mulc(rgb('3a9a98'), 0.8 + 0.3 * (x.across ?? 0)), spec: 1.2, gloss: 55, specC: [0.75, 1, 1] })
  const LEATHER = (x) => ({ c: mulc(rgb('3a2414'), 0.75 + 0.4 * fbm((x.U ?? 0) * 1.5, (x.V ?? 0) * 1.5, 5)), spec: 0.1, gloss: 8 })
  const POOL = (x) => ({ c: mulc(rgb('3a0404'), 0.8 + 0.4 * fbm(x.lp[0] * 0.6, x.lp[2] * 0.6, 3)), spec: 0.8, gloss: 40, noGround: true, rim: 0 })

  const scene = ({ t = 0, atk, die = 0 }) => {
    const ph = TAU * t, sw = Math.sin(ph), bob = 0.22 * sw
    let lean = 0, L = [-1.6, 9.9 + bob, 1.4], R = [2.2, 9.5 + bob, 4.2], D = norm(sub(R, L)), butt = 2.4, ahead = 3.4
    if (atk !== undefined) {
      D = norm([0.3, -0.04, 1])
      const push = [-2.2, 2.6, 0.8][atk]; lean = [-0.12, 0.28, 0.1][atk]
      L = add([-1.0, 9.9, 0.8], scl(D, push)); R = add(L, scl(D, 3.4)); butt = 2.2; ahead = 3.4
    }
    const upper = (p) => turn(p, [0, 7.4, -0.6], [1, 0, 0], lean)
    const torso = turnPts([[0, 7.2, -0.8, 1.9], [0, 9.6, -0.1, 2.25 * (1 + 0.03 * sw)], [0, 12.0, 1.0, 2.15], [0, 13.5, 2.0, 1.7]], [0, 7.4, -0.6], [1, 0, 0], lean)
    const neckPts = turnPts([[0, 13.4, 1.9, 1.3], [0, 14.4, 3.0, 1.05], [0, 15.0 + bob * 0.5, 3.9, 1.0]], [0, 7.4, -0.6], [1, 0, 0], lean)
    const hU = (p) => upper([p[0], p[1] + bob * 0.5, p[2]])
    const sc = [
      tube(torso, VEST, { ref: [0, 0, -1] }),
      tube(neckPts, SKIN),
      ell(hU([0, 15.4, 4.3]), [1.25, 1.1, 1.4], SKIN),
      tube([[...hU([0, 15.3, 4.6]), 1.05], [...hU([0, 15.0, 6.0]), 0.8], [...hU([0, 14.7, 7.0]), 0.55]], SKIN, { fy: 0.75 }),
      tube([[...hU([0, 14.6, 4.7]), 0.8], [...hU([0, 14.3, 6.4]), 0.45]], SKIN, { fy: 0.6 }),
      ell([0, 7.0, -0.4], [2.05, 0.95, 1.85], LEATHER),
      tube([[0, 7.4, -1.6, 1.5], [0, 5.0, -3.4, 1.15], [0.8 + sw * 0.4, 2.4, -4.6, 0.75], [2.2 + sw * 0.8, 0.8, -5.2, 0.35], [3.4 + sw, 0.45, -4.6, 0.1]], SKIN),
    ]
    for (const [p, l] of [[[0, 16.6, 4.1], 1.4], [[0, 16.5, 3.3], 1.6], [[0, 15.7, 2.5], 1.4], [[0, 14.8, 1.6], 1.2], [[0, 13.8, 0.6], 1.0], [[0, 12.6, -0.3], 0.8], [[0, 11.2, -1.0], 0.6]]) {
      const b = hU(p), tip = hU(add(p, scl(norm([0, 0.8, -0.6]), l)))
      sc.push(tube([[...b, 0.4], [...tip, 0]], CREST, { caps: false }))
    }
    for (const s of [-1, 1]) {
      sc.push(tube([[s * 1.6, 7.5, -0.6, 1.25], [s * 2.1, 4.8, 1.3, 0.95], [s * 2.0, 1.6, -0.7, 0.6], [s * 2.1, 0.4, 0.8, 0.45]], LIMB))
      sc.push(ell([s * 2.1, 0.35, 1.1], [0.8, 0.35, 1.1], SKIN))
      sc.push(glow(hU([s * 0.72, 15.85, 5.05]), 'ff2a14', 0.75, { halo: 0.2, hot: 0.4 }))
    }
    const sh = (s) => upper([s * 2.0, 12.4, 1.5])
    sc.push(tube([[...sh(1), 0.85], [...lerpP(sh(1), R, 0.5).map((v, i) => v + [0.9, -0.4, -0.6][i]), 0.7], [...R, 0.55]], LIMB))
    sc.push(tube([[...sh(-1), 0.85], [...lerpP(sh(-1), L, 0.5).map((v, i) => v + [-0.9, -0.5, -0.4][i]), 0.7], [...L, 0.55]], LIMB))
    sc.push(ball(R, 0.6, SKIN), ball(L, 0.6, SKIN))
    const b0 = add(L, scl(D, -butt)), tb = add(R, scl(D, ahead)), tip = add(tb, scl(D, 2.3))
    sc.push(tube([[...b0, 0.3], [...tb, 0.3]], WOOD), ball(tb, 0.42, LEATHER), tube([[...tb, 0.55], [...add(tb, scl(D, 1.0)), 0.45], [...tip, 0]], STEEL, { facets: 4 }))
    if (atk === 1) sc.push(glow(add(tip, scl(D, 0.2)), 'd0ffff', 1.4, { free: true, halo: 0.3, hot: 0.8 }))
    let out = sc
    if (die) {
      const k = smooth(0.1, 0.65, die)
      out = xform(out, rot([0, 0, 1.5 * k]), [-2.4, 0, 0], [0, 0.5 * k, 0])
      if (die > 0.45) out.unshift(ell([-8, 0.05, 0], [6 * smooth(0.45, 1, die), 0.1, 3.5 * smooth(0.45, 1, die)], POOL))
    }
    return out
  }
  SWAMP.Lizardman = {
    size: [22, 26], idle: [300, 180, 150, 150, 180, 300], scene, grade: { gain: 1.4 },
    portrait: { focus: [0, 15.0, 5.0], scale: 2.1, yaw: 0.55, pitch: 0.1, bg: ['2c2c14', '050505'] },
  }
}

// Tormented slimes: see-through ooze with things caught inside, each kind its own shape, colour and contents.
function goo({ c0, c1, tint, alpha = 0.45, em = [0, 0, 0], specC = [1, 1, 1], crust }) {
  const [A, Bc, T] = [c0, c1, tint].map(rgb)
  return (x) => {
    const q = x.lp ?? x.p, f = Math.pow(1 - Math.abs(x.nc[2]), 3), n = fbm(q[0] * 0.7, q[1] * 0.7, q[2] * 0.7)
    let c = mulc(mixc(A, Bc, clamp(0.5 + 0.5 * (x.side ?? 0))), 0.8 + 0.4 * n), a = alpha + (0.95 - alpha) * f
    if (crust && n > crust) { c = mulc(c, 0.5); a = 0.95 }
    return { c, alpha: a, tint: T, spec: 1.2, gloss: 90, specC, wrap: 0.5, em }
  }
}
const bubbles = (seed, t, n, box, mat) => Array.from({ length: n }, (_, i) => {
  const [x, z] = [mix(-box, box, hash(i, seed)), mix(-box * 0.8, box * 0.8, hash(i, seed + 1))], y = 1.2 + ((hash(i, seed + 2) * 5 + t * 2.2) % 5)
  return ball([x, y, z], 0.25 + 0.25 * hash(i, seed + 3), mat)
})
const sag = (d, ph, k = 1) => 1 + k * (0.045 * Math.sin(3 * Math.atan2(d[2], d[0]) + ph) * (1 - Math.abs(d[1])) + 0.06 * (vnoise(d[0] * 1.3 + 5, d[1] * 1.3, d[2] * 1.3) - 0.5))
/** Squash `k` (<0 flattens, >0 stretches) and melting `melt` (0..1) of a slime body ellipsoid. */
const blob = (c, r, mat, ph, { k = 0, melt = 0, dz = 0 } = {}) => ell([c[0] * (1 + melt * 0.4), c[1] * (1 + k) * (1 - melt * 0.78), c[2] + dz], [r[0] * (1 - k * 0.5) * (1 + melt * 0.45), r[1] * (1 + k) * (1 - melt * 0.75), r[2] * (1 - k * 0.5) * (1 + melt * 0.45)], mat, { tr: true, floor: 0, wobble: (d) => sag(d, ph) })
const sink = (sc, melt) => (melt ? xform(sc, [[1, 0, 0], [0, 1 - melt * 0.8, 0], [0, 0, 1]], [0, 0, 0]) : sc)

{
  const GOO = goo({ c0: '123a0a', c1: '3a7a1a', tint: 'a8e070', alpha: 0.16, em: [0.02, 0.06, 0.01], specC: [0.9, 1, 0.8] })
  const BONE = (x) => ({ c: mulc(rgb('e0d4a8'), 0.8 + 0.3 * fbm((x.U ?? 0) * 2, (x.V ?? 0) * 2, 4)), spec: 0.25, gloss: 14, em: [0.06, 0.06, 0.04] })
  const HOLE = () => ({ c: rgb('140e06') })
  const BUB = () => ({ c: rgb('9ae070'), spec: 1, gloss: 60, em: [0.05, 0.12, 0.02] })
  const GLOB = () => ({ c: rgb('5ac828'), spec: 1, gloss: 50, em: [0.15, 0.35, 0.05] })
  const scene = ({ t = 0, atk, die = 0 }) => {
    const ph = TAU * t, melt = smooth(0, 0.8, die)
    let k = 0.05 * Math.sin(ph), dz = 0
    if (atk === 0) k = -0.18; if (atk === 1) { k = 0.1; dz = 1.5 } if (atk === 2) k = -0.04
    const o = { k, melt, dz }
    const sc = [
      blob([0, 3.6, 0], [6.6, 4.6, 5.8], GOO, ph, o),
      blob([-2.6, 6.4 + 0.3 * Math.sin(ph + 1), -1.6], [3.2, 3.0, 3.0], GOO, ph + 1, o),
      tube([[-4.8, 1.2, 2.5, 1.5], [-6.6, 0.7, 4.6, 0.9], [-7.4, 0.45, 5.8 + 0.3 * Math.sin(ph), 0.4]], GOO, { tr: true }),
      tube([[4.6, 1.2, 2.2, 1.4], [6.2, 0.6, 3.4, 0.8], [7.0, 0.4, 3.8 + 0.3 * Math.cos(ph), 0.35]], GOO, { tr: true }),
    ]
    const inner = [
      ell([0.4, 4.6, 0.8], [2.0, 2.1, 2.3], BONE, { rot: [0.35, -0.15, 0] }),
      ball([-0.35, 4.6, 2.75], 0.62, HOLE), ball([1.15, 4.6, 2.45], 0.62, HOLE), ball([0.5, 3.75, 3.0], 0.32, HOLE),
      ell([0.75, 2.6, 2.1], [1.35, 0.6, 1.2], BONE, { rot: [0.35, 0.45, 0] }),
      ...[0, 1, 2].map((i) => tube([[-3.8 + i * 0.4, 1.8 + i * 0.2, -0.6 - i * 0.7, 0.24], [-3.0 + i * 0.4, 3.4 + i * 0.1, -0.3 - i * 0.7, 0.22], [-1.8 + i * 0.4, 3.5, 0.1 - i * 0.7, 0.2]], BONE)),
      tube([[1.8, 1.6, -2.5, 0.3], [3.6, 2.2, -0.8, 0.25]], BONE), ball([1.8, 1.6, -2.5], 0.45, BONE), ball([3.6, 2.2, -0.8], 0.42, BONE),
      ...bubbles(3, t, 7, 4, BUB),
    ]
    sc.push(...sink(inner, melt))
    if (atk === 1) for (const [z, y, r] of [[7, 6, 1.0], [9.5, 5.2, 0.75], [11.6, 4.4, 0.55]]) sc.push(ball([0.3, y, z], r, GLOB), glow([0.3, y + 0.4, z + 0.5], 'b8ff70', 0.6, { free: true, halo: 0 }))
    if (atk === 2) for (const [x, z] of [[1.4, 12], [-1.2, 12.8], [0.2, 13.6], [2.2, 13.2]]) sc.push(ball([x, 0.35, z], 0.45, GLOB))
    return sc
  }
  SWAMP.TormentedSlimeGreen = {
    size: [22, 18], idle: [160, 140, 140, 140, 160, 140, 140, 140], scene, grade: { gain: 1.1 },
    portrait: { focus: [0.8, 4.4, 1.2], scale: 1.4, yaw: 0.15, pitch: 0.2, bg: ['1c3410', '030603'] },
  }
}
{
  const GOO = goo({ c0: '3e1804', c1: '8a4a0c', tint: 'd88a20', alpha: 0.3, em: [0.04, 0.015, 0], specC: [1, 0.85, 0.6], crust: 0.68 })
  const CRYSTAL = (x) => ({ c: mulc(rgb('e0a030'), 0.75 + 0.35 * (x.across ?? 0)), spec: 1.3, gloss: 70, specC: [1, 0.9, 0.7], em: [0.14, 0.07, 0] })
  const BEETLE = () => ({ c: rgb('2a1408'), spec: 0.9, gloss: 40, specC: [0.6, 1, 0.5] })
  const BUB = () => ({ c: rgb('f0c060'), spec: 1, gloss: 60, em: [0.1, 0.06, 0] })
  const shards = [[[-1.5, 7.5, -1.5], [-2.8, 10.8, -2.6], 0.85], [[1.4, 8.0, -1.0], [2.2, 11.6, -1.8], 0.95], [[3.6, 6.4, -0.8], [6.0, 8.6, -1.6], 0.7], [[-4.0, 5.6, 0.2], [-6.4, 7.4, 0.4], 0.65], [[0.2, 7.2, 1.8], [0.6, 9.4, 3.2], 0.55]]
  const beetle = (p, yaw) => { const R = rot([yaw, 0, 0]), at = (x, y, z) => add(p, ap(R, [x, y, z])); return [ell(p, [0.7, 0.45, 1.0], BEETLE, { R }), ball(at(0, 0, 1.0), 0.38, BEETLE), ...[-1, 1].flatMap((s) => [-0.5, 0.2, 0.8].map((z) => tube([[...at(s * 0.5, -0.1, z), 0.13], [...at(s * 1.1, -0.35, z + 0.2), 0.1]], BEETLE)))] }
  const scene = ({ t = 0, atk, die = 0 }) => {
    const ph = TAU * t, melt = smooth(0, 0.8, die)
    let k = 0.035 * Math.sin(ph), dz = 0
    if (atk === 0) k = -0.15; if (atk === 1) { k = 0.06; dz = 2.5 } if (atk === 2) { k = -0.03; dz = 1 }
    const o = { k, melt, dz }
    const sc = [
      blob([0, 3.8, 0], [5.8, 4.4, 5.2], GOO, ph, o),
      blob([-2.8, 6.4, -0.8], [2.6, 2.8, 2.4], GOO, ph + 1, o),
      blob([2.4, 6.8, 0.2], [2.4, 2.6, 2.3], GOO, ph + 2, o),
      tube([[-2.0, 4.6, 3.6, 0.9], [-2.2, 2.4, 4.6, 0.6], [-2.1, 0.8 - 0.3 * Math.sin(ph), 4.9, 0.4]], GOO, { tr: true }),
      tube([[2.8, 5.0, 3.2, 0.8], [3.1, 3.0, 4.2, 0.5], [3.2, 1.6 - 0.3 * Math.cos(ph), 4.4, 0.32]], GOO, { tr: true }),
    ]
    const inner = [...beetle([-1.8, 3.6, 1.5], 0.8), ...beetle([2.0, 5.6, 0.6], -1.2), ...beetle([0.6, 2.2, -1.6], 2.4), ...bubbles(5, t * 0.5, 5, 3.5, BUB)]
    const hard = shards.map(([b, tip, r]) => tube([[...b, r], [...lerpP(b, tip, 0.6), r * 0.75], [...tip, 0]], CRYSTAL, { facets: 5 }))
    sc.push(...xform(sink([...inner, ...hard], melt), rot(), [0, 0, 0], [0, 0, dz]))
    if (atk === 1) for (const [x, y, z] of [[0.6, 7, 8.5], [-1.2, 6, 10], [1.4, 5.2, 11.4]]) { const b = [x, y, z]; sc.push(tube([[...b, 0.45], [...add(b, [0, 0.4, 1.6]), 0]], CRYSTAL, { facets: 4 }), glow(add(b, [0, 0.3, 1.2]), 'ffd070', 0.6, { free: true, halo: 0 })) }
    if (atk === 2) for (const [x, z] of [[1.2, 12], [-1.6, 12.6], [0.2, 13.4]]) sc.push(tube([[x, 0.3, z, 0.35], [x + 0.3, 0.9, z + 0.8, 0]], CRYSTAL, { facets: 4 }))
    return sc
  }
  SWAMP.TormentedSlimeAmber = {
    size: [22, 20], idle: [200, 160, 160, 160, 200, 160, 160, 160], scene, grade: { gain: 1.05 },
    portrait: { focus: [0, 5.4, 0.8], scale: 1.3, yaw: 0.2, pitch: 0.2, bg: ['3a2008', '060402'] },
  }
}
{
  const GOO = goo({ c0: '12041c', c1: '381450', tint: '8a50c0', alpha: 0.4, em: [0.03, 0, 0.06], specC: [0.85, 0.65, 1] })
  const EYE = (x) => {
    const d = x.ld
    if (d[2] > 0.78 && Math.abs(d[0]) < 0.11) return { c: rgb('050208'), spec: 1, gloss: 60 }
    if (d[2] > 0.55) return { c: rgb('d0a018'), spec: 1, gloss: 60, em: [0.35, 0.22, 0] }
    return { c: mulc(rgb('a89880'), 0.8 + 0.3 * vnoise(d[0] * 6, d[1] * 6, d[2] * 6)), spec: 1, gloss: 60 }
  }
  const TENDRIL = (x) => ({ c: mixc(rgb('1e0a2a'), rgb('6a3090'), smooth(0.4, 1, x.u ?? 0)), spec: 0.9, gloss: 45, specC: [0.8, 0.6, 1], em: mulc([0.1, 0, 0.18], smooth(0.75, 1, x.u ?? 0)) })
  const scene = ({ t = 0, atk, die = 0 }) => {
    const ph = TAU * t, melt = smooth(0, 0.8, die)
    let k = 0.05 * Math.sin(ph), reach = 0, back = 0
    if (atk === 0) { k = -0.12; back = 1 } if (atk === 1) { k = 0.06; reach = 1 } if (atk === 2) { reach = 0.4 }
    const o = { k, melt }
    const sc = [
      blob([0, 3.6, 0], [6.0, 4.2, 5.4], GOO, ph, o),
      blob([-2.4, 6.6, -0.6], [2.5, 2.4, 2.4], GOO, ph + 1, o),
      blob([2.2, 6.9, -0.8], [2.4, 2.6, 2.3], GOO, ph + 2, o),
    ]
    const tend = [[-3.0, 7.6, -1.6, -1], [3.2, 7.8, -1.2, 1], [-0.6, 8.4, -2.2, -0.4], [1.0, 6.0, -3.6, 0.6]].map(([x, y, z, s], i) => {
      const w = Math.sin(ph + i * 1.7) * 0.8, up = 3.2 + i * 0.3
      if (i === 0 && reach) return tube([[x, y, z, 0.8], [x - 0.5, y + 0.5, z + 3 * reach, 0.6], [x * 0.3, y - 1.5 * reach, z + 8 * reach, 0.4], [0, y - 3 * reach, z + 13 * reach, 0.12]], TENDRIL)
      return tube([[x, y, z, 0.75], [x + s * 1.2 + w, y + up * 0.55 + back, z - 0.6 - back, 0.55], [x + s * 2.4 + w * 1.4, y + up + back * 1.2, z - 0.3 - back * 1.6, 0.35], [x + s * 2.0 + w * 2, y + up + 1.3 + back, z + 0.8 - back, 0.1]], TENDRIL)
    })
    const eyes = [[[-2.3, 6.0, 3.1], 1.3], [[2.0, 6.5, 2.9], 1.4], [[0.1, 3.6, 5.3], 1.15]].map(([p, r]) => ball(p, r, EYE))
    const stars = Array.from({ length: 6 }, (_, i) => glow([mix(-4.5, 4.5, hash(i, 31)), mix(1, 7, hash(i, 32)), mix(-3.5, 3.5, hash(i, 33))], 'e8d0ff', 0.45, { through: true, halo: 0, alpha: 0.2 + 0.5 * Math.abs(Math.sin(ph + i)) * (1 - die) }))
    sc.push(...sink([...tend, ...(die < 0.6 ? eyes : []), ...stars], melt))
    if (atk === 1) sc.push(glow([0, 7.6 - 3, -1.6 + 13.4], 'e0a0ff', 1.3, { free: true, halo: 0.3, hot: 0.7 }))
    return sc
  }
  SWAMP.TormentedSlimePurple = {
    size: [22, 20], idle: [160, 140, 140, 140, 160, 140, 140, 140], scene, grade: { gain: 1.3 },
    portrait: { focus: [0, 5.2, 2.6], scale: 1.4, yaw: 0.1, pitch: 0.15, bg: ['2a0c3c', '040208'] },
  }
}

function lerpP(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)] }

// --- death ----------------------------------------------------------------------------------------------------------------------------
const DEATH = [{ d: 0, flash: 0.45 }, { d: 0.2 }, { d: 0.45 }, { d: 0.7 }, { d: 0.9 }, { d: 1, gone: 0.3 }, { d: 1, gone: 0.6 }, { d: 1, gone: 0.88 }]
const DEATH_DELAYS = [110, 110, 100, 100, 130, 140, 140, 160]
const dissolve = (gone = 0, k = 0, flash = 0) => (img) => img.map((r, y) => r.map((p, x) => {
  if (!p) return p
  if (gone && 0.55 * hash(x, y, k) + 0.45 * vnoise(x / 2.2, y / 2.2, 3) < gone) return null
  return flash ? mixc(p, [1, 0.35, 0.25], flash) : gone ? mulc(p, 1 - gone * 0.5) : p
}))

// --- build ----------------------------------------------------------------------------------------------------------------------------
export async function build(id) {
  const g = SWAMP[id], [w, h] = g.size, F = g.idle.length, dir = join(ROOT, 'public/assets/monsters')
  const idleScenes = g.idle.map((_, k) => g.scene({ t: k / F }))
  const pitch = g.pitch ?? PITCH, grade = { sat: 1.02, contrast: 1.18, ...g.grade }
  const { scale, oy } = fit(idleScenes, { w, h, pitch, yaws: Object.values(VIEWS) })
  const shot = (scene, yaw, o = {}) => render(scene, { w, h, scale, oy: oy[yaw], yaw, pitch, grade, seed: hash(id.length, F), ...o })
  const views = Object.fromEntries(Object.entries(VIEWS).map(([d, yaw]) => [d, idleScenes.map((sc) => shot(sc, yaw))]))
  const m = Math.ceil(h / 2), big = (yaw) => ({ w: w + 2 * m, h: h + m, ox: w / 2 + m, oy: oy[yaw] + m })
  const atk = Object.values(VIEWS).map((yaw) => [0, 1, 2].map((a) => shot(g.scene({ atk: a }), yaw, big(yaw))))
  const dead = (g.death ?? DEATH).map(({ d, gone, flash }, k) => shot(g.scene({ die: d }), 0, { ...big(0), post: dissolve(gone, k, flash) }))
  const P = g.portrait, [inner, outer] = P.bg.map(rgb), fc = camOf(P.yaw, P.pitch)(P.focus)
  const portrait = render(g.scene({ t: 0 }), {
    w: 20, h: 20, ss: 8, yaw: P.yaw, pitch: P.pitch, scale: P.scale, ox: 10 - fc[0] * P.scale, oy: 10 + fc[1] * P.scale, grade: g.grade, seed: 11,
    grade: { sat: 1.02, contrast: 1.18, ...g.grade }, bg: (x, y) => mulc(mixc(inner, outer, smooth(2, 13, Math.hypot(x - 9.5, y - 7))), 0.85 + 0.3 * hash(x, y, 5)),
  })
  await gif(views.down, g.idle, 0).toFile(join(dir, `${id}V2.gif`))
  await png(sheet([views.left, views.right, views.up])).toFile(join(dir, `${id}V2_turn.png`))
  await png(sheet(atk)).toFile(join(dir, `${id}V2_attack.png`))
  await gif(dead, g.deathDelays ?? DEATH_DELAYS, 1).toFile(join(dir, `${id}V2_death.gif`))
  await rgbPng(portrait).toFile(join(dir, `portraits/${id}V2.png`))
  return { views, atk, dead, portrait, w, h, m }
}

/** Every monster on one sheet: idle loop, left/right/back, attack down + right, death, portrait. */
async function preview(results, file) {
  const Z = 5, gap = 2, layers = []
  let y = 0, width = 0
  for (const r of results) for (const cells of [[...r.views.down, ...['left', 'right', 'up'].map((d) => r.views[d][0]), r.portrait], [...r.atk[0], ...r.atk[2]], r.dead]) {
    let x = 0, rowH = 0
    for (const img of cells) { layers.push({ input: await png(img).toBuffer(), left: x, top: y }); x += img[0].length + gap; rowH = Math.max(rowH, img.length) }
    y += rowH + gap; width = Math.max(width, x)
  }
  const base = await sharp({ create: { width, height: y, channels: 4, background: '#2c2a30' } }).composite(layers).png().toBuffer()
  await sharp(base).resize(width * Z, y * Z, { kernel: 'nearest' }).toFile(file)
  const close = [], cw = Math.max(...results.map((r) => r.w)) * 3 + 6
  let ch = 0
  for (const r of results) { for (const [j, img] of [r.views.down[0], r.views.right[0], r.views.up[0]].entries()) close.push({ input: await png(img).toBuffer(), left: j * (r.w + 2), top: ch }); ch += r.h + 2 }
  const cb = await sharp({ create: { width: cw, height: ch, channels: 4, background: '#2c2a30' } }).composite(close).png().toBuffer()
  await sharp(cb).resize(cw * 10, ch * 10, { kernel: 'nearest' }).toFile(file.replace('.png', '-zoom.png'))
}

if (isMain(import.meta.url)) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SWAMP), out = []
  for (const id of ids) { const t = Date.now(); out.push(await build(id)); console.log(`${id}: ${Date.now() - t}ms`) }
  const file = `/tmp/gob/swamp-${Date.now() % 100000}.png`; await preview(out, file); console.log(file)
}
