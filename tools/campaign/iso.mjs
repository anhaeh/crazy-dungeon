// Isometric picture of a voxel model: each cube shows its top, its left face (-x) and its right face (+z).
// Light comes from the top left, and faces that touch another voxel are darkened a little.
const shade = (c, k) => c.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v * k))))

/**
 * `tw`/`th`: half-width and half-height of a voxel's top, in pixels. `vh`: height of one layer.
 * Returns a raw RGBA buffer and its size, cropped to the drawing plus a 2 px margin.
 */
export function renderIso(model, { tw = 4, th = 2, vh = 4 } = {}) {
  const cells = [...model.cells].map(([at, c]) => { const [x, y, z] = at.split(',').map(Number); return { x, y, z, c } })
  const solid = new Set(cells.map(({ x, y, z }) => `${x},${y},${z}`))
  const near = (x, y, z) => solid.has(`${x},${y},${z}`)
  const pts = cells.flatMap(({ x, y, z }) => [[x, y, z], [x + 1, y + 1, z + 1]].map(([a, b, d]) => [(a - d) * tw, (a + d) * th - b * vh]))
  const minX = Math.min(...pts.map((p) => p[0])) - 2, maxX = Math.max(...pts.map((p) => p[0])) + 2
  const minY = Math.min(...pts.map((p) => p[1])) - 2, maxY = Math.max(...pts.map((p) => p[1])) + 2
  const w = maxX - minX, h = maxY - minY
  const buf = Buffer.alloc(w * h * 4)
  const put = (x, y, rgb) => {
    const px = x - minX, py = y - minY
    if (px < 0 || py < 0 || px >= w || py >= h) return
    buf.set([...rgb, 255], (py * w + px) * 4)
  }
  const face = (corners, rgb) => {
    const xs = corners.map((p) => p[0]), ys = corners.map((p) => p[1])
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) for (let x = Math.min(...xs); x < Math.max(...xs); x++) {
      let inside = false
      for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
        const [xi, yi] = corners[i], [xj, yj] = corners[j]
        if ((yi > y + 0.5) !== (yj > y + 0.5) && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside
      }
      if (inside) put(x, y, rgb)
    }
  }
  const P = (x, y, z) => [(x - z) * tw, (x + z) * th - y * vh]
  cells.sort((a, b) => (a.x + a.z) - (b.x + b.z) || a.y - b.y || a.x - b.x)
  for (const { x, y, z, c } of cells) {
    const glow = c[3] !== undefined && c[3] < 255
    const ao = (dx, dy, dz) => (near(x + dx, y + dy, z + dz) ? 0.82 : 1)
    const top = glow ? c : shade(c, 1.2 * ao(0, 1, 0))
    const left = glow ? c : shade(c, 0.62 * ao(-1, 0, 0))
    const right = glow ? c : shade(c, 0.88 * ao(0, 0, 1))
    face([P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)], top)
    face([P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)], right)
    face([P(x, y, z), P(x, y, z + 1), P(x, y + 1, z + 1), P(x, y + 1, z)], left)
  }
  return { w, h, buf }
}
