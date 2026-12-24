// A tiny point-splat 3D renderer for monster sprites, after the look of the original pre-rendered ones: bodies are tubes and
// ellipsoids lit by one warm torch from the upper left over a cold, dark ambient, rendered `ss` times larger and averaged down,
// so every pixel keeps its own mid-tone instead of a flat palette colour.
// Model space: x right, y up, z forward (the monster faces +z). A view turns the model by `yaw` and looks down at it by `pitch`.
import { sharp } from './env.mjs'

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
export const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
const fract = (x) => x - Math.floor(x)
export const hash = (x, y = 0, z = 0) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453)

export function vnoise(x, y, z = 0) {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)]
  const f = (t) => t * t * (3 - 2 * t), [fx, fy, fz] = [f(x - ix), f(y - iy), f(z - iz)], h = (a, b, c) => hash(ix + a, iy + b, iz + c)
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), fx), mix(h(0, 1, 0), h(1, 1, 0), fx), fy), mix(mix(h(0, 0, 1), h(1, 0, 1), fx), mix(h(0, 1, 1), h(1, 1, 1), fx), fy), fz)
}
export function fbm(x, y, z = 0, oct = 3) {
  let s = 0, a = 0.5, n = 0
  for (let i = 0; i < oct; i++) { s += a * vnoise(x, y, z); n += a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5 }
  return s / n
}
/** Jittered-grid Voronoi: distance to the nearest and second nearest cell centre, and the nearest cell's random id. */
export function cells(u, v, seed = 0) {
  const [iu, iv] = [Math.floor(u), Math.floor(v)]
  let d1 = 9, d2 = 9, id = 0
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const [cx, cy] = [iu + dx, iv + dy], px = cx + 0.15 + 0.7 * hash(cx, cy, 1 + seed), py = cy + 0.15 + 0.7 * hash(cx, cy, 2 + seed)
    const d = Math.hypot(u - px, v - py)
    if (d < d1) { d2 = d1; d1 = d; id = hash(cx, cy, 3 + seed) } else if (d < d2) d2 = d
  }
  return { d1, d2, id }
}

// --- vectors ------------------------------------------------------------------------------------------------------------------------
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a) => Math.hypot(a[0], a[1], a[2])
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]))
export const ap = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]]
/** Turn by `yaw` about y (forward towards +x), then `pitch` about x (positive tips the front down), then `roll` about z. */
export function rot([yaw = 0, pitch = 0, roll = 0] = []) {
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)]
  return mm(mm([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]], [[1, 0, 0], [0, cb, -sb], [0, sb, cb]]), [[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]])
}
export const IDENT = rot()

// --- primitives ---------------------------------------------------------------------------------------------------------------------
/** Ellipsoid. `o.rot` turns it, `o.wobble(dir)` scales its radius per direction, `o.tr` makes it see-through. */
export const ell = (c, r, mat, o = {}) => ({ kind: 'ell', c, r, mat, R: o.R ?? rot(o.rot), ...o })
export const ball = (c, r, mat, o) => ell(c, [r, r, r], mat, o)
/** Tube along a Catmull-Rom spline through `pts` ([x, y, z, radius]); `fx`/`fy` flatten its section, `facets` cuts it into a prism. */
export const tube = (pts, mat, o = {}) => ({ kind: 'tube', pts, mat, ref: [0, 1, 0], ...o })
/** A point of light, stamped after the averaging so it stays one bright pixel: eyes, sparks, bolts. */
export const glow = (p, hex, size = 1, o = {}) => ({ kind: 'glow', p, c: typeof hex === 'string' ? rgb(hex) : hex, size, ...o })

/** Turns/moves a whole scene: point -> pivot + M (point - pivot) + move. */
export function xform(scene, M, pivot = [0, 0, 0], move = [0, 0, 0]) {
  const f = (p) => add(add(pivot, ap(M, sub(p, pivot))), move)
  return scene.map((p) => {
    if (p.kind === 'ell') return { ...p, c: f(p.c), R: mm(M, p.R) }
    if (p.kind === 'tube') return { ...p, pts: p.pts.map((q) => [...f(q), q[3]]), ref: ap(M, p.ref) }
    return { ...p, p: f(p.p) }
  })
}

function spline(pts, sub) {
  if (pts.length < 3) return pts.map((p) => [...p])
  const P = [pts[0], ...pts, pts.at(-1)], out = []
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
  for (let i = 1; i < P.length - 2; i++) for (let s = 0; s < sub; s++) {
    const t = s / sub, q = [0, 1, 2, 3].map((k) => cr(P[i - 1][k], P[i][k], P[i + 1][k], P[i + 2][k], t))
    q[3] = Math.max(0, q[3]); out.push(q)
  }
  out.push([...pts.at(-1)])
  return out
}
const perp = (v, t) => { const p = sub(v, scl(t, dot(v, t))); return len(p) < 1e-4 ? null : norm(p) }

function sampleEll(p, step, cb) {
  const [rx, ry, rz] = p.r, big = Math.max(rx, ry, rz), nt = Math.max(4, Math.ceil((Math.PI * big) / step))
  const at = (th, ph) => { const d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)], k = p.wobble ? p.wobble(d) : 1; return [[rx * d[0] * k, ry * d[1] * k, rz * d[2] * k], d] }
  for (let i = 0; i <= nt; i++) {
    const th = (Math.PI * i) / nt, st = Math.sin(th), ring = Math.max(1, Math.ceil((2 * Math.PI * Math.max(rx, rz) * st * 1.15) / step))
    for (let j = 0; j < ring; j++) {
      const ph = (2 * Math.PI * (j + (i % 2) * 0.5)) / ring, [lp, d] = at(th, ph)
      let ln = norm([d[0] / rx, d[1] / ry, d[2] / rz])
      if (p.wobble && st > 0.05) {
        const e = 0.02, dth = sub(at(th + e, ph)[0], at(th - e, ph)[0]), dph = sub(at(th, ph + e)[0], at(th, ph - e)[0])
        const n = norm(cross(dph, dth)); ln = dot(n, lp) < 0 ? scl(n, -1) : n
      }
      const P = add(p.c, ap(p.R, lp)), floored = p.floor !== undefined && P[1] < p.floor
      if (floored) P[1] = p.floor
      cb(p, P, floored ? [0, -1, 0] : ap(p.R, ln), { lp, ld: d, side: d[1], across: d[0], front: d[2], U: ph * Math.max(rx, rz), V: th * ry, u: ph / (2 * Math.PI), v: th / Math.PI })
    }
  }
}

function sampleTube(p, step, cb) {
  const Q = spline(p.pts, p.sub ?? 8), n = Q.length, Ls = [0], T = []
  for (let i = 0; i < n - 1; i++) { const d = sub(Q[i + 1], Q[i]); Ls.push(Ls[i] + len(d)); T.push(norm(d)) }
  T.push(T[n - 2])
  const Ns = [perp(p.ref, T[0]) ?? perp([0, 0, -1], T[0]) ?? perp([1, 0, 0], T[0])]
  for (let i = 1; i < n; i++) Ns.push(perp(Ns[i - 1], T[i]) ?? Ns[i - 1])
  const total = Ls[n - 1], fx = p.fx ?? 1, fy = p.fy ?? 1, rMax = Math.max(...Q.map((q) => q[3])), F = p.facets
  const ring = (C, r, Tt, Nn, s, keep) => {
    const B = cross(Tt, Nn), na = Math.max(5, Math.ceil((2 * Math.PI * r * Math.max(fx, fy) * 1.15) / step))
    for (let j = 0; j < na; j++) {
      const a = -Math.PI + (2 * Math.PI * (j + 0.5)) / na
      let [cx, cy, nx, ny] = [Math.cos(a), Math.sin(a), Math.cos(a), Math.sin(a)]
      if (F) {
        const k = Math.floor(((a + Math.PI) / (2 * Math.PI)) * F), a0 = -Math.PI + (2 * Math.PI * k) / F, a1 = a0 + (2 * Math.PI) / F, t = (a - a0) / (a1 - a0)
        cx = mix(Math.cos(a0), Math.cos(a1), t); cy = mix(Math.sin(a0), Math.sin(a1), t); nx = Math.cos((a0 + a1) / 2); ny = Math.sin((a0 + a1) / 2)
      }
      const pos = add(C, add(scl(Nn, cx * r * fy), scl(B, cy * r * fx))), nrm = norm(add(scl(Nn, nx / fy), scl(B, ny / fx)))
      if (keep && !keep(nrm)) continue
      cb(p, pos, nrm, { U: s, V: a * rMax, u: total ? s / total : 0, a, side: nx, across: ny, r, rMax })
    }
  }
  let i = 0
  for (let s = 0; s <= total; s += step) {
    while (i < n - 2 && Ls[i + 1] < s) i++
    const t = clamp((s - Ls[i]) / (Ls[i + 1] - Ls[i] || 1)), C = Q[i].map((v, k) => mix(v, Q[i + 1][k], t))
    if (C[3] > 0.01) ring(C, C[3], T[i], Ns[i], s)
  }
  if (p.caps === false) return
  for (const [k, dir] of [[0, scl(T[0], -1)], [n - 1, T[n - 1]]]) {
    const r = Q[k][3]; if (r < 0.06) continue
    const s0 = k ? total : 0, nc = Math.max(2, Math.ceil((Math.PI * r) / 2 / step))
    for (let j = 1; j <= nc; j++) {
      const b = ((Math.PI / 2) * j) / nc, C = add(Q[k], scl(dir, Math.sin(b) * r * Math.min(fx, fy)))
      ring(C, Math.cos(b) * r, T[k], Ns[k], s0)
    }
  }
}

export function sample(scene, step, cb) {
  for (const p of scene) {
    if (p.kind === 'ell') sampleEll(p, step, cb)
    else if (p.kind === 'tube') sampleTube(p, step, cb)
    else cb(p, p.p, null, null)
  }
}

// --- camera -------------------------------------------------------------------------------------------------------------------------
export const camOf = (yaw, pitch) => {
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)]
  return (v) => { const X = v[0] * cy + v[2] * sy, Z = -v[0] * sy + v[2] * cy; return [X, v[1] * cp - Z * sp, v[1] * sp + Z * cp] }
}
/**
 * One scale for every view so the monster keeps its size when it turns, each view resting on the bottom row.
 * Returns { scale, oy: { [yaw]: oy } } for scenes rendered `w` x `h` with x = 0 on the middle column.
 */
export function fit(scenes, { w, h, pitch, yaws, margin = 0.5 }) {
  let maxX = 0, span = 0; const lo = {}
  for (const yaw of yaws) {
    const cam = camOf(yaw, pitch); let [a, b] = [Infinity, -Infinity]
    for (const sc of scenes) sample(sc.filter((p) => p.kind !== 'glow'), 0.3, (_p, P) => { const c = cam(P); maxX = Math.max(maxX, Math.abs(c[0])); a = Math.min(a, c[1]); b = Math.max(b, c[1]) })
    lo[yaw] = a; span = Math.max(span, b - a)
  }
  const scale = Math.min((w / 2 - margin) / maxX, (h - 2 * margin) / span)
  return { scale, oy: Object.fromEntries(yaws.map((y) => [y, h - margin + lo[y] * scale])) }
}

// --- rendering ----------------------------------------------------------------------------------------------------------------------
const LIGHT = norm([-0.55, 0.72, 0.5]), HALF = norm(add(LIGHT, [0, 0, 1]))
const TORCH = [1.05, 0.88, 0.68], SKY = [0.16, 0.17, 0.24], RIM = [0.34, 0.4, 0.62]

/**
 * Renders `scene` into a `w` x `h` image (rows of [r, g, b, 255] or null). `ox`/`oy` place model (0, 0, 0) in output pixels.
 * Materials take the surface point and return { c, spec, gloss, specC, em, wrap, shade, rim } (+ { alpha, tint } when `tr`).
 */
export function render(scene, { w, h, ss = 6, yaw = 0, pitch = 0.55, scale, ox = w / 2, oy, grade = {}, seed = 0, bg, post }) {
  const W = w * ss, H = h * ss, n = W * H, cam = camOf(yaw, pitch), step = 0.72 / (ss * scale)
  const Az = new Float32Array(n).fill(-1e9), Ac = new Float32Array(n * 3)
  const Bz = new Float32Array(n).fill(-1e9), Bc = new Float32Array(n * 3), Ba = new Float32Array(n), Bt = new Float32Array(n * 3)
  const glows = []
  sample(scene, step, (prim, P, N, ctx) => {
    const c = cam(P), px = (ox + c[0] * scale) * ss, py = (oy - c[1] * scale) * ss
    if (prim.kind === 'glow') { glows.push({ ...prim, X: ox + c[0] * scale, Y: oy - c[1] * scale, D: c[2] }); return }
    const ix = Math.floor(px), iy = Math.floor(py)
    if (ix < -1 || iy < -1 || ix >= W || iy >= H) return
    const Z = prim.tr ? Bz : Az
    let any = false
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const x = ix + dx, y = iy + dy; if (x >= 0 && y >= 0 && x < W && y < H && c[2] > Z[y * W + x]) any = true }
    if (!any) return
    const nc = cam(N)
    if (nc[2] < -0.35) return
    ctx.p = P; ctx.n = N; ctx.nc = nc
    const m = prim.mat(ctx), wrap = m.wrap ?? 0
    const diff = Math.max(0, (dot(nc, LIGHT) + wrap) / (1 + wrap)), hemi = 0.55 + 0.45 * nc[1]
    const gao = m.noGround ? 1 : 0.42 + 0.58 * smooth(-0.3, 3.4, P[1])
    const sp = m.spec ? m.spec * Math.pow(Math.max(0, dot(nc, HALF)), m.gloss ?? 20) : 0, specC = m.specC ?? TORCH
    const rim = (m.rim ?? 0.22) * Math.pow(1 - Math.max(0, nc[2]), 3) * Math.max(0, 0.3 - nc[0] * 0.7)
    const k = m.shade ?? 1, em = m.em ?? [0, 0, 0], out = [0, 0, 0]
    for (let i = 0; i < 3; i++) out[i] = m.c[i] * (SKY[i] * hemi + TORCH[i] * diff) * gao * k + sp * specC[i] + rim * RIM[i] + em[i]
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const x = ix + dx, y = iy + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue
      const j = y * W + x; if (c[2] <= Z[j]) continue
      Z[j] = c[2]
      if (prim.tr) { Bc.set(out, j * 3); Ba[j] = m.alpha ?? 0.5; Bt.set(m.tint ?? [1, 1, 1], j * 3) } else Ac.set(out, j * 3)
    }
  })
  // composite the see-through layer over the opaque one
  const Zf = new Float32Array(n).fill(-1e9), col = new Float32Array(n * 3)
  for (let j = 0; j < n; j++) {
    const [za, zb] = [Az[j], Bz[j]]
    if (za < -1e8 && zb < -1e8) continue
    Zf[j] = Math.max(za, zb)
    // with nothing inside, a see-through body shows its own dark depths
    for (let i = 0; i < 3; i++) col[j * 3 + i] = zb > za ? Bc[j * 3 + i] * Ba[j] + (za < -1e8 ? 0.22 : Ac[j * 3 + i]) * (1 - Ba[j]) * Bt[j * 3 + i] : Ac[j * 3 + i]
  }
  // contact shadows where a nearer part overlaps
  const R = Math.max(2, Math.round(ss * 0.9)), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]
  const ao = new Float32Array(n).fill(1)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const j = y * W + x; if (Zf[j] < -1e8) continue
    let occ = 0
    for (const [dx, dy] of dirs) {
      const a = Math.round(x + dx * R), b = Math.round(y + dy * R); if (a < 0 || b < 0 || a >= W || b >= H) continue
      const z = Zf[b * W + a]; if (z > -1e8 && z - Zf[j] > 0.9) occ += Math.min(1, (z - Zf[j] - 0.9) / 1.4)
    }
    ao[j] = 1 - 0.55 * Math.min(1, occ / 3)
  }
  // average down
  const { gain = 1, sat = 0.9, contrast = 1.12, pivot = 0.22 } = grade
  let img = Array.from({ length: h }, () => Array(w).fill(null))
  for (let fy = 0; fy < h; fy++) for (let fx = 0; fx < w; fx++) {
    let cnt = 0; const s = [0, 0, 0]
    for (let y = fy * ss; y < (fy + 1) * ss; y++) for (let x = fx * ss; x < (fx + 1) * ss; x++) {
      const j = y * W + x; if (Zf[j] < -1e8) continue
      cnt++; for (let i = 0; i < 3; i++) s[i] += col[j * 3 + i] * ao[j]
    }
    const f = cnt / (ss * ss)
    if (f < 0.42) continue
    const edge = mix(0.72, 1, smooth(0.42, 0.95, f))
    let c = s.map((v) => (v / cnt) * edge * gain)
    const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
    c = c.map((v) => clamp((l + (v - l) * sat - pivot) * contrast + pivot) * (1 + (hash(fx, fy, seed + 7) - 0.5) * 0.1))
    img[fy][fx] = c
  }
  // points of light
  for (const g of glows) {
    const sx = Math.floor(g.X * ss), sy = Math.floor(g.Y * ss), j = sy * W + sx
    const inside = sx >= 0 && sy >= 0 && sx < W && sy < H
    if (inside && (g.through ? Az[j] : Zf[j]) > g.D + 0.45) continue
    const r = g.size * scale * 0.5, hot = g.hot ?? 0.35
    if (r < 0.8) {
      const [x, y] = [Math.floor(g.X), Math.floor(g.Y)]
      if (!img[y] || x < 0 || x >= w || (!img[y][x] && !g.free)) continue
      img[y][x] = mixc(img[y][x] ?? g.c, mixc(g.c, [1, 1, 1], hot * 0.5), g.alpha ?? 0.95)
      if (g.halo !== 0) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = img[y + dy]?.[x + dx]; if (q) img[y + dy][x + dx] = mixc(q, g.c, (g.halo ?? 0.3) * (g.alpha ?? 1)) }
      continue
    }
    for (let y = Math.floor(g.Y - r - 1); y <= g.Y + r + 1; y++) for (let x = Math.floor(g.X - r - 1); x <= g.X + r + 1; x++) {
      if (!img[y] || x < 0 || x >= w) continue
      const d = Math.hypot(x + 0.5 - g.X, y + 0.5 - g.Y) / r, k = (1 - smooth(0.5, 1.3, d)) * (g.alpha ?? 1)
      if (k <= 0) continue
      const cc = mixc(g.c, [1, 1, 1], hot * (1 - Math.min(1, d)))
      if (!img[y][x]) { if (g.free && k > 0.45) img[y][x] = cc } else img[y][x] = mixc(img[y][x], cc, k)
    }
  }
  if (post) img = post(img) ?? img
  if (bg) img = img.map((r, y) => r.map((p, x) => p ?? bg(x, y)))
  return img.map((r) => r.map((p) => p && [...p.map((v) => Math.round(clamp(v) * 255)), 255]))
}

// --- output -------------------------------------------------------------------------------------------------------------------------
export const blank = (w, h) => Array.from({ length: h }, () => Array(w).fill(null))
const raw = (img) => { const [h, w] = [img.length, img[0].length], b = Buffer.alloc(w * h * 4); img.forEach((r, y) => r.forEach((p, x) => p && b.set(p, (y * w + x) * 4))); return b }
export const png = (img) => sharp(raw(img), { raw: { width: img[0].length, height: img.length, channels: 4 } }).png()
export const rgbPng = (img) => sharp(raw(img), { raw: { width: img[0].length, height: img.length, channels: 4 } }).removeAlpha().png()
export const gif = (frames, delay, loop) => {
  const [w, h] = [frames[0][0].length, frames[0].length]
  return sharp(Buffer.concat(frames.map(raw)), { raw: { width: w, height: h * frames.length, channels: 4, pageHeight: h } })
    .gif({ delay, loop, dither: 0, reuse: false, keepDuplicateFrames: true, effort: 10, interFrameMaxError: 0, interPaletteMaxError: 0 })
}
export const sheet = (rows) => {
  const [w, h] = [rows[0][0][0].length, rows[0][0].length], out = blank(w * rows[0].length, h * rows.length)
  rows.forEach((fs, r) => fs.forEach((f, c) => f.forEach((row, y) => row.forEach((p, x) => { if (p) out[r * h + y][c * w + x] = p }))))
  return out
}
