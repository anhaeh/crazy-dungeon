// The props of each theme. Tall ones stand against a north wall; low ones (up to 8 layers) go anywhere.
import { pal } from '../terrains/lib.mjs'
import { glow, grain, MID, model, mottle, SIZE, split2x2 } from './voxel.mjs'

const FIRE = pal('#c8641c', '#ffb43c', '#fff0b0')
const IRON = pal('#1c1e26', '#30343f', '#454b5a', '#666e80')
const WOOD = pal('#2e1d14', '#46301f', '#5e422a', '#7a5938')
const BONE = pal('#4d3a2c', '#7c6750', '#a48e6e', '#cdb992', '#e4d6b4')
const LEAF = pal('#1a3511', '#294e18', '#426f25', '#5f9434')

const flame = (m, x, y, z) => { m.set(x, y, z, glow(FIRE[1])); m.set(x, y + 1, z, glow(FIRE[2])) }
/** A skull facing the camera, 5 wide; `x, y, z` is its front bottom left. */
const skull = (m, x, y, z, bone = BONE) => {
  m.box(x, y + 1, z - 3, x + 4, y + 3, z, mottle(bone, 3, 5)).box(x + 1, y + 4, z - 2, x + 3, y + 4, z - 1, bone[4]).box(x + 1, y, z - 2, x + 3, y, z, bone[2])
  for (const [dx, dy] of [[1, 2], [3, 2], [2, 1]]) m.set(x + dx, y + dy, z, pal('#120b0a')[0])
}

const cave = () => {
  const ROCK = pal('#3a2e2b', '#54433b', '#6f594b', '#8d725d', '#ab8b6c')
  const GEM = pal('#2c3f8c', '#4a6ad0', '#8fb0f0', '#e2edff')
  const CAP = pal('#14595a', '#23827c', '#3fb3a2', '#7fe0c6')
  const STEM = pal('#8f8468', '#b8ac8a', '#dcd2b2')
  const GOLD = pal('#a8701c', '#e0a030', '#ffe08a')
  return {
    stalagmite() {
      const m = model()
      for (const [x, z, r, h] of [[9, 8, 6.4, 15], [15, 12, 3.6, 8], [4, 13, 3.4, 6], [10, 15, 2.4, 3]])
        m.turn(x, z, 0, h, (y) => (r - 0.6) * (1 - y / (h + 1)) ** 0.8 + 0.6 + (y % 4 === 0 ? 0.5 : 0), (a, y, c) => mottle(ROCK, 1 + Math.round((y / h) * 2), 1)(a, y, c))
      return m
    },
    giant_mushroom() {
      const m = model()
      m.turn(MID, 9, 0, 10, (y) => 2.6 - y * 0.08 + (y < 2 ? 0.9 : 0), mottle(STEM, 1, 3))
      m.fill((x, y, z) => y >= 9 && ((x - MID) / 9.2) ** 2 + ((y - 9) / 6) ** 2 + ((z - 9) / 8.4) ** 2 <= 1, mottle(CAP, 1, 4))
      m.tint((x, y, z) => y === 9 && Math.hypot(x - MID, z - 9) > 2.5, glow(CAP[2]))
      for (const [x, z] of [[6, 13], [12, 14], [14, 8], [9, 9], [5, 7], [10, 5]]) m.tint((a, y, c) => y > 10 && Math.hypot(a - x, c - z) < 1.6, glow(CAP[3]))
      for (const [x, z, h] of [[4, 16, 2], [16, 15, 3]]) { m.turn(x, z, 0, h, 0.6, STEM[2]).turn(x, z, h, h, 2.2, glow(CAP[2])).turn(x, z, h + 1, h + 1, 1.2, glow(CAP[3])) }
      return m
    },
    boulder() {
      const m = model()
      m.ball(9, 1.5, 9, 7.6, 6, 6.8, (x, y, z) => mottle(ROCK, y > 5 ? 3 : y > 3 ? 2 : 1, 6)(x, y, z)).ball(14, 0.5, 14, 4, 3.6, 3.4, (x, y, z) => mottle(ROCK, y > 2 ? 3 : 2, 7)(x, y, z)).ball(4, 0, 15, 2.4, 2.2, 2.2, mottle(ROCK, 2, 8))
      m.tint((x, y, z) => Math.abs(x - 7 - y * 0.6 - (z % 3) * 0.4) < 0.6, ROCK[0]) // fissure
      return m.tint((x, y, z) => y < 1, mottle(ROCK, 1, 9))
    },
    crystals() {
      const m = model()
      m.ball(MID, 0, 10, 8, 2, 6.5, mottle(ROCK, 1, 10))
      for (const [a, b, r] of [[[10, 0, 9], [11, 8, 7], 2.5], [[7, 0, 10], [3.5, 6, 8.5], 1.9], [[13, 0, 11], [16.5, 5, 11.5], 1.8], [[9, 0, 13], [8, 4, 15.5], 1.5]])
        m.rod(a, b, r, 0.6, (x, y, z) => { const lit = x + z * 0.4 < (a[0] + b[0]) / 2 + 4; return glow(GEM[y > b[1] - 2 ? 3 : lit ? 2 : 1]) })
      return m
    },
    minecart() {
      const m = model()
      m.box(2, 2, 5, 17, 6, 14, mottle(WOOD, 2, 11)).box(3, 4, 6, 16, 6, 13, null)
      for (let x = 3; x <= 16; x++) for (let z = 6; z <= 13; z++) { m.cut(x, 6, z); m.set(x, 5, z, grain(x, 5, z) < 0.5 ? GOLD[1] : GOLD[0]); if (Math.hypot((x - MID) / 6, (z - 9.5) / 3.5) < 0.9 && grain(x, 6, z) < 0.8) m.set(x, 6, z, grain(x, 7, z) < 0.25 ? glow(GOLD[2]) : GOLD[1]) }
      m.tint((x, y, z) => (x === 2 || x === 17 || z === 14 || z === 5) && (y === 6 || y === 2 || x === 2 || x === 17), mottle(IRON, 2, 12))
      for (const x of [5, 14]) for (const z of [4, 15]) m.fill((a, y, c) => c === z && Math.hypot(a - x, y - 1.6) < 2.2, IRON[1]).set(x, 2, z, IRON[3])
      return m
    },
    supplies() { // crate, barrel and a sack forgotten by some miner
      const m = model()
      m.box(2, 0, 3, 10, 7, 11, mottle(WOOD, 2, 13)).tint((x, y, z) => x < 11 && z < 12 && [x === 2 || x === 10, y === 0 || y === 7, z === 3 || z === 11].filter(Boolean).length > 1, WOOD[0])
      m.tint((x, y, z) => z === 11 && x > 2 && x < 10 && y > 0 && y < 7 && Math.abs(x - 2 - y) < 1, WOOD[3])
      m.turn(15, 8, 0, 7, (y) => 3.1 + Math.sin((y / 7) * Math.PI) * 0.8, (x, y, z) => (y === 1 || y === 6 ? IRON[2] : WOOD[x % 2 ? 1 : 2]))
      return m.ball(12, 1, 15, 3.6, 3.4, 2.8, mottle(pal('#6b5a3c', '#85714c', '#a08a60'), 1, 14)).turn(12, 15, 4, 5, 0.9, pal('#85714c')[0])
    },
  }
}

const crypt = () => {
  const STONE = pal('#2b2f3c', '#434a5e', '#5a6379', '#757f98', '#97a1b8')
  const CLAY = pal('#4e2c22', '#6e4030', '#8d5840', '#ab7452')
  const WAX = pal('#b8ad8c', '#ded6b8')
  const EARTH = pal('#17151a', '#231f22', '#302a2b')
  const VOID = pal('#07070a')[0]
  return {
    column() {
      const m = model()
      m.box(3, 0, 3, 16, 1, 16, mottle(STONE, 2, 1)).turn(MID, MID, 2, 2, 6.4, STONE[3])
      m.turn(MID, MID, 3, 14, 4.8, (x, y, z) => (Math.floor(((Math.atan2(z - MID, x - MID) + Math.PI) / Math.PI) * 9) % 2 ? STONE[1] : mottle(STONE, 3, 2)(x, y, z)))
      return m.turn(MID, MID, 14, 14, 5.6, STONE[4]).box(5, 15, 5, 14, 15, 14, mottle(STONE, 3, 3))
    },
    statue() { // hooded guardian leaning on a sword
      const m = model()
      m.box(3, 0, 4, 16, 2, 16, mottle(STONE, 1, 4)).tint((x, y, z) => y === 2, mottle(STONE, 2, 4))
      m.turn(MID, 9, 3, 11, (y) => 5.4 - (y - 3) * 0.22, (x, y, z) => ((x + (z > 9 ? 1 : 0)) % 3 === 0 && y < 9 ? STONE[2] : mottle(STONE, 3, 5)(x, y, z)))
      m.ball(MID, 13, 9, 3.4, 3.4, 3.4, mottle(STONE, 3, 6)).fill((x, y, z) => z >= 11 && z <= 13 && x >= 8 && x <= 11 && y >= 11 && y <= 13, VOID)
      m.set(8, 12, 13, glow(pal('#5596c4')[0])).set(11, 12, 13, glow(pal('#5596c4')[0]))
      return m.box(9, 3, 15, 10, 9, 15, STONE[4]).box(7, 8, 15, 12, 8, 15, STONE[2]).box(9, 10, 15, 10, 10, 15, STONE[4])
    },
    candelabra() {
      const m = model()
      m.turn(MID, 9, 0, 0, 4.6, IRON[1]).turn(MID, 9, 1, 1, 2.8, IRON[2]).turn(MID, 9, 2, 10, 0.9, (x, y) => IRON[y % 4 === 0 ? 3 : 2])
      m.box(3, 8, 9, 16, 8, 10, IRON[2]).box(9, 8, 4, 10, 8, 14, IRON[2])
      for (const [x, z, y] of [[3, 9, 9], [16, 9, 9], [9, 14, 9], [9, 4, 9], [9, 9, 11]]) {
        m.box(x - 1, y - 1, z - 1, x + 1, y - 1, z + 1, IRON[3]).box(x, y, z, x, y + 2, z, WAX[1])
        flame(m, x, y + 3, z)
      }
      for (const [x, z] of [[4, 14], [15, 15]]) { m.turn(x, z, 0, 0, 1.6, WAX[0]).box(x, 0, z, x, 2, z, WAX[1]); flame(m, x, 3, z) }
      return m
    },
    sarcophagus() {
      const m = model()
      m.box(1, 0, 4, 18, 4, 15, mottle(STONE, 2, 7)).tint((x, y, z) => y === 0 || (z === 15 && y === 4), STONE[1])
      m.tint((x, y, z) => z === 15 && y > 0 && y < 4 && x % 4 !== 1, STONE[1])
      m.box(1, 5, 5, 18, 5, 16, mottle(STONE, 3, 8)).box(3, 6, 7, 16, 6, 14, mottle(STONE, 3, 9)) // the lid has been pushed
      m.box(5, 5, 4, 14, 5, 4, null).tint((x, y, z) => y === 4 && z === 4, VOID)
      return m.tint((x, y, z) => y === 6 && ((z === 10 && x > 4 && x < 15) || (x === 7 && z > 7 && z < 14)), STONE[1])
    },
    urns() {
      const m = model()
      const urn = (x, z, h, r, seed) => m.turn(x, z, 0, h, (y) => { const t = y / h; return t > 0.85 ? r * 0.62 : r * (0.55 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.5) }, (a, y, c) => (Math.abs(y - h * 0.55) < 0.6 ? WAX[0] : mottle(CLAY, 2, seed)(a, y, c))).turn(x, z, h, h, r * 0.35, VOID)
      urn(6, 7, 8, 4.4, 1); urn(14, 9, 6, 3.6, 2); urn(8, 15, 4, 2.7, 3)
      for (const [x, z] of [[14, 15], [16, 16], [13, 17], [15, 14]]) m.set(x, 0, z, CLAY[2]).set(x + 1, 0, z, CLAY[1]) // shards
      return m
    },
    broken_column() {
      const m = model()
      const flutes = (x, y, z) => (Math.floor(((Math.atan2(z - 7, x - 7) + Math.PI) / Math.PI) * 8) % 2 ? STONE[1] : mottle(STONE, 3, 10)(x, y, z))
      m.box(1, 0, 1, 13, 0, 13, mottle(STONE, 1, 11)).fill((x, y, z) => y > 0 && y <= 7 && Math.hypot(x - 7, z - 7) <= 4.8 && y < 5.5 + (x - z) * 0.35 + grain(x, 0, z) * 1.6, flutes)
      m.fill((x, y, z) => x >= 9 && x <= 17 && Math.hypot(y - 2.4, z - 15.5) <= 2.8, (x, y, z) => (x === 9 || x === 17 ? STONE[3] : (y + z) % 3 === 0 ? STONE[1] : STONE[3])) // fallen drum
      for (const [x, z] of [[3, 15], [5, 17], [16, 10]]) m.box(x, 0, z, x + 1, 1, z + 1, STONE[2])
      return m
    },
    gravestone() {
      const m = model()
      m.fill((x, y, z) => ((x - MID) / 7) ** 2 + ((y + 1) / 3) ** 2 + ((z - 13) / 5.6) ** 2 <= 1, mottle(EARTH, 1, 12))
      m.fill((x, y, z) => z >= 5 && z <= 8 && y <= 8 && Math.abs(x - MID) <= (y < 5 ? 5.5 : Math.sqrt(Math.max(0, 31 - (y - 4) ** 2 * 1.6))), mottle(STONE, 2, 13))
      m.tint((x, y, z) => z === 8 && ((x > 8 && x < 11 && y > 1 && y < 8) || (y === 5 && x > 6 && x < 13)), STONE[0])
      m.box(4, 1, 14, 4, 3, 14, WAX[1]); flame(m, 4, 4, 14)
      return m
    },
  }
}

const plateau = () => {
  const ROCK = pal('#4a4a44', '#66655e', '#827f77', '#9f9c92', '#bdbbb0')
  const MOSS = mottle(LEAF, 1, 30, 0.3)
  const PETAL = pal('#e8e2d0', '#d9a62e', '#b4322a', '#9aaef0')
  const WATER = pal('#1c4a4c', '#3f8480', '#a8dccc')
  const leafy = (m, balls, seed) => {
    for (const [x, y, z, r] of balls) m.fill((a, b, c) => Math.hypot(a - x, (b - y) * 1.25, c - z) <= r - grain(a, b, c, seed) * 1.3, (a, b, c) => mottle(LEAF, b > y + r * 0.35 ? 2 : b < y - r * 0.2 ? 0 : 1, seed, 0.25)(a, b, c))
  }
  return {
    tree() {
      const m = model()
      m.rod([9, 0, 10], [10, 9, 9], 2.2, 1.4, mottle(WOOD, 1, 1)).rod([9, 6, 10], [4, 10, 11], 1.1, 0.7, WOOD[1]).rod([10, 6, 9], [15, 10, 8], 1.1, 0.7, WOOD[2])
      for (const [x, z] of [[5, 12], [13, 13], [12, 6], [6, 7]]) m.rod([9, 1, 10], [x, 0, z], 1.1, 0.5, WOOD[1])
      leafy(m, [[9.5, 12, 9, 5.6], [4.5, 11, 10.5, 4.2], [15, 11, 8, 4.4], [10, 11, 13.5, 4]], 2)
      return m
    },
    obelisk() {
      const m = model()
      m.box(3, 0, 3, 16, 0, 16, mottle(ROCK, 1, 3)).box(5, 1, 5, 14, 1, 14, mottle(ROCK, 2, 4))
      m.fill((x, y, z) => y > 1 && Math.max(Math.abs(x - MID), Math.abs(z - MID)) <= (y > 13 ? 2.6 - (y - 13) : 3.6 - (y - 2) * 0.09), mottle(ROCK, 3, 5, 0.12))
      for (const [y, xs] of [[12, [8, 9, 10, 11]], [11, [8, 11]], [9, [9, 10]], [8, [8, 9, 10, 11]], [6, [8, 10]], [5, [9, 11]]]) for (const x of xs) m.tint((a, b, c) => a === x && b === y && c >= 11, ROCK[0])
      return m.tint((x, y, z) => x < 8 && y < 12 && z > 7 && grain(x, y, z, 6) < 0.75 - y * 0.05, MOSS)
    },
    bush() {
      const m = model()
      leafy(m, [[8, 2.5, 8, 6], [13, 2, 12, 5], [5, 1.5, 13, 4]], 7)
      for (const [x, z, c] of [[6, 9, 2], [10, 6, 2], [13, 13, 2], [9, 12, 2], [15, 10, 2], [4, 14, 2], [11, 10, 2]]) { let y = 9; while (y > 0 && !m.has(x, y, z)) y--; if (y) m.set(x, y + 1, z, PETAL[c]) }
      return m
    },
    mossy_rock() {
      const m = model()
      m.ball(9, 1, 9, 7.5, 6.6, 6.4, mottle(ROCK, 2, 8)).ball(15, 0, 14, 3.6, 4, 3.2, mottle(ROCK, 2, 9))
      m.tint((x, y, z) => !m.has(x, y + 1, z) && y > 2 && grain(x, 0, z, 10) < 0.7 && x < 12, MOSS)
      for (const [x, z] of [[4, 16], [6, 16], [17, 9]]) m.box(x, 0, z, x, 2, z, LEAF[2]).set(x + 1, 0, z, LEAF[1])
      return m
    },
    stump() {
      const m = model()
      m.turn(9, 9, 0, 5, (y) => (y < 2 ? 6.8 - y : 5.4), (x, y, z) => (x % 3 === 0 ? WOOD[0] : mottle(WOOD, 1, 11)(x, y, z)))
      m.tint((x, y, z) => y === 5, (x, y, z) => { const d = Math.hypot(x - 9, z - 9); return d > 4.5 ? WOOD[0] : Math.floor(d) % 2 ? pal('#a88358')[0] : pal('#c29c6c')[0] })
      for (const [x, y, z] of [[13, 2, 13], [15, 1, 11], [10, 3, 15]]) m.box(x - 1, y, z, x + 2, y, z + 1, pal('#c2683a')[0]).box(x, y + 1, z, x + 1, y + 1, z, pal('#e09058')[0])
      return m.rod([9, 1, 9], [2, 0, 16], 1.4, 0.7, WOOD[1])
    },
    fallen_pillar() {
      const m = model()
      m.fill((x, y, z) => x >= 1 && x <= 12 && Math.hypot(y - 3.4, z - 9) <= 4.2 && x < 11.5 + grain(0, y, z) * 2, (x, y, z) => (x % 6 === 1 ? ROCK[1] : (y * 2 + z) % 4 === 0 ? ROCK[1] : mottle(ROCK, y > 6 ? 4 : y > 3 ? 3 : 2, 12, 0.12)(x, y, z)))
      m.fill((x, y, z) => x >= 14 && x <= 18 && Math.hypot(y - 3, z - 13 + (x - 16) * 0.4) <= 3.6, mottle(ROCK, 2, 13))
      m.tint((x, y, z) => y > 4 && grain(x, 0, z, 14) < 0.5 && x < 9, MOSS)
      for (const [x, z] of [[4, 15], [7, 16], [15, 6]]) m.box(x, 0, z, x, 1, z, LEAF[2]).set(x, 2, z, PETAL[0])
      return m
    },
    well() {
      const m = model()
      m.fill((x, y, z) => { const d = Math.hypot(x - MID, z - MID); return y <= 5 && d <= 8.2 && d > 5 }, (x, y, z) => { const a = Math.floor(((Math.atan2(z - MID, x - MID) + Math.PI) / Math.PI) * 8 + (y >> 1) * 0.5); return y === 5 ? mottle(ROCK, 3, 15)(x, y, z) : ROCK[a % 2 ? 1 : 2] })
      m.turn(MID, MID, 0, 3, 5.4, (x, y, z) => WATER[grain(x, 0, z, 16) < 0.08 ? 2 : (x + z) % 5 === 0 ? 1 : 0])
      return m.tint((x, y, z) => x > 12 && y > 1 && grain(x, y, z, 17) < 0.5, MOSS)
    },
  }
}

const inferno = () => {
  const OBSIDIAN = pal('#161014', '#241a20', '#35262d', '#4c3840')
  const LAVA = pal('#c03a0c', '#f07818', '#ffc848', '#fff0a8')
  const FLESH = pal('#3a1012', '#5c1c1a', '#7c2c24', '#a04434', '#c0604a')
  const hot = (y) => glow(LAVA[y < 2 ? 2 : y < 4 ? 1 : 0])
  return {
    claw() { // ribs of something buried, closing over an ember
      const m = model()
      for (const [x, z, tx, tz, h] of [[2, 13, 8, 10, 13], [17, 13, 11, 10, 13], [4, 5, 8, 8, 15], [15, 5, 11, 8, 15]]) {
        let prev = [x, 0, z]
        for (let i = 1; i <= 6; i++) {
          const t = i / 6, out = Math.sin(t * Math.PI) * 1.6 * Math.sign(x - MID)
          const next = [x + (tx - x) * t * t + out, h * t, z + (tz - z) * t * t]
          m.rod(prev, next, 1.9 - t * 1.1, 1.8 - t * 1.2, (a, y, c) => mottle(BONE, y > h * 0.7 ? 3 : y < 3 ? 1 : 2, 1)(a, y, c))
          prev = next
        }
      }
      return m.ball(MID, 0, 9.5, 5, 2.2, 4, (x, y, z) => (grain(x, y, z, 2) < 0.5 ? glow(LAVA[1]) : OBSIDIAN[1]))
    },
    brazier() {
      const m = model()
      for (const [x, z] of [[4, 5], [15, 5], [MID, 15]]) m.rod([x, 0, z], [MID, 8, 9], 1.1, 0.9, IRON[2])
      skull(m, 7, 3, 13)
      m.turn(MID, 9, 7, 10, (y) => 3.4 + (y - 7) * 0.9, (x, y) => IRON[y === 10 ? 3 : 1])
      m.turn(MID, 9, 10, 10, 5, glow(LAVA[1]))
      return m.fill((x, y, z) => y > 10 && Math.hypot(x - MID, z - 9) < 4.6 - (y - 10) * 0.85 + (grain(x, 0, z, 3) - 0.5) * 2.2, (x, y, z) => { const d = Math.hypot(x - MID, z - 9) + (y - 10) * 0.55; return glow(LAVA[d < 2 ? 3 : d < 3.6 ? 2 : 1]) })
    },
    skull_pile() {
      const m = model()
      m.ball(MID, 0, 10, 8.4, 3, 7, (x, y, z) => mottle(BONE, 1, 4, 0.35)(x, y, z))
      skull(m, 2, 0, 15); skull(m, 12, 0, 16); skull(m, 7, 1, 17); skull(m, 4, 3, 11); skull(m, 10, 3, 12)
      return m.rod([15, 2, 8], [18, 1, 13], 0.8, 0.8, BONE[3]).rod([1, 1, 9], [5, 3, 6], 0.8, 0.8, BONE[3])
    },
    magma_rock() {
      const m = model()
      m.ball(9, 1, 9, 7.6, 7, 6.6, mottle(OBSIDIAN, 2, 5)).ball(15, 0, 14, 3.8, 4, 3.4, mottle(OBSIDIAN, 2, 6))
      return m.tint((x, y, z) => Math.abs(Math.sin(x * 0.75 + y * 0.5) * 2.2 + z - 10 + Math.sin(y * 0.9 + x) * 1.2) < 0.75 || Math.abs(x - 6 - Math.sin(y + z * 0.6) * 1.6) < 0.7, (x, y) => hot(y))
    },
    shards() {
      const m = model()
      m.ball(MID, 0, 10, 8, 1.4, 6.6, (x, y, z) => (grain(x, y, z, 7) < 0.45 ? glow(LAVA[grain(x, y, z, 8) < 0.4 ? 2 : 1]) : OBSIDIAN[1]))
      for (const [a, b, r] of [[[10, 0, 8], [12, 8, 6], 2.6], [[6, 0, 9], [2.5, 7, 8], 2.1], [[14, 0, 12], [17.5, 5, 13], 1.9], [[9, 0, 13], [8, 5, 16.5], 1.8]])
        m.rod(a, b, r, 0.5, (x, y, z) => OBSIDIAN[x < a[0] + ((b[0] - a[0]) * y) / b[1] ? 3 : z > a[2] ? 2 : 1])
      return m
    },
    pod() { // something is about to hatch
      const m = model()
      m.ball(MID, 3.6, 9, 6.2, 5, 5.6, (x, y, z) => mottle(FLESH, y > 5 ? 3 : y < 2 ? 1 : 2, 9)(x, y, z))
      for (const [x, z] of [[2, 14], [17, 13], [4, 4], [16, 5], [MID, 17]]) m.rod([MID, 1.5, 9], [x, 0, z], 1.8, 0.8, mottle(FLESH, 1, 10))
      m.tint((x, y, z) => z > 10 && Math.abs(x - MID) < 2.2 - Math.abs(y - 4) * 0.6, (x) => glow(LAVA[x === 9 || x === 10 ? 2 : 1]))
      return m.tint((x, y, z) => y > 6 && (x + z) % 4 === 0, FLESH[4])
    },
  }
}

const swamp = () => {
  const BARK = pal('#1a1510', '#2a2219', '#3a3022', '#4d412e')
  const MOSS = pal('#1a2810', '#273c16', '#36521d', '#4d6c28')
  const MUD = pal('#17180f', '#27291b', '#3b3c28')
  const WATER = pal('#102019', '#21392c', '#44705a')
  const REED = pal('#3c3c18', '#5c5a26', '#837c36')
  const CAT = pal('#3a200e', '#5a3418')
  const WISP = pal('#2a5a44', '#5ea884', '#c4f0d0')
  const bark = (seed) => mottle(BARK, 1, seed, 0.35)
  const hanging = (m, x, y, z, len) => { for (let i = 0; i < len; i++) m.set(x, y - i, z, MOSS[i === len - 1 ? 0 : i % 3 === 1 ? 2 : 1]) }
  const reeds = (m, spots, seed) => {
    for (const [x, z, h] of spots) {
      m.box(x, 0, z, x, h, z, (a, y) => REED[y > h - 3 ? 2 : y > 2 ? 1 : 0])
      if ((x + z + seed) % 2) m.box(x, h - 2, z, x, h, z, (a, y) => CAT[y === h ? 0 : 1])
    }
  }
  const pool = (m, x, z, rx, rz, seed) => m.fill((a, y, c) => y === 0 && ((a - x) / rx) ** 2 + ((c - z) / rz) ** 2 <= 1 - grain(a, 0, c, seed) * 0.25, (a, y, c) => WATER[grain(a, 1, c, seed) < 0.1 ? 2 : (a + c) % 5 === 0 ? 1 : 0])
  return {
    dead_tree() { // drowned cypress, bearded with moss
      const m = model()
      for (const [x, z] of [[4, 13], [15, 13], [6, 5], [14, 6], [9, 16]]) m.rod([9.5, 2, 9.5], [x, 0, z], 2, 0.8, bark(1))
      m.rod([9.5, 0, 9.5], [9, 10, 9], 2.6, 1.5, bark(2)).rod([9, 9, 9], [3, 14, 10], 1.3, 0.5, bark(3)).rod([9, 8, 9], [16, 13, 8], 1.2, 0.5, bark(4)).rod([9, 10, 9], [10, 15, 7], 1, 0.4, BARK[2])
      m.rod([5, 12.5, 10], [3, 15, 13], 0.7, 0.4, BARK[1]).rod([14, 11.5, 8], [17, 15, 11], 0.7, 0.4, BARK[1])
      for (const [x, y, z, len] of [[4, 13, 11, 6], [6, 12, 10, 4], [15, 12, 9, 7], [13, 11, 9, 3], [10, 14, 8, 5], [17, 14, 11, 4], [3, 14, 13, 5]]) hanging(m, x, y, z, len)
      return m.tint((x, y, z) => y < 3 && grain(x, y, z, 5) < 0.4, MOSS[1])
    },
    totem() { // a warning planted by the bog folk
      const m = model()
      m.ball(MID, 0, 9, 5, 1.6, 4.4, mottle(MUD, 1, 6))
      m.turn(MID, 9, 0, 13, 1.6, bark(7)).box(5, 11, 9, 14, 11, 9, BARK[2])
      skull(m, 7, 12, 11)
      m.set(8, 14, 11, glow(WISP[1])).set(10, 14, 11, glow(WISP[1]))
      for (const [x, len] of [[5, 5], [14, 4], [7, 3], [12, 6]]) { m.set(x, 10, 10, BONE[2]); hanging(m, x, 9, 10, len) }
      for (const [x, y] of [[9, 7], [10, 5], [9, 3]]) m.set(x, y, 11, BONE[3])
      return m
    },
    cattails() {
      const m = model()
      pool(m, 9.5, 10, 8, 6.5, 8)
      reeds(m, [[4, 8, 7], [6, 6, 8], [5, 11, 5], [9, 5, 8], [12, 7, 6], [14, 9, 8], [15, 12, 5], [8, 13, 4], [11, 15, 6], [3, 14, 4]], 1)
      return m
    },
    rotten_log() {
      const m = model()
      m.fill((x, y, z) => x >= 1 && x <= 18 && Math.hypot(y - 3, z - 10 + (x - 9) * 0.15) <= 3.4 - (x > 15 ? (x - 15) * 0.3 : 0), (x, y, z) => (x === 1 ? BARK[3] : x % 5 === 2 ? BARK[0] : bark(9)(x, y, z)))
      m.tint((x, y, z) => x === 1 && Math.hypot(y - 3, z - 11.2) < 2, MUD[0])
      m.tint((x, y, z) => !m.has(x, y + 1, z) && grain(x, 0, z, 10) < 0.35, (x, y, z) => MOSS[grain(x, y, z, 11) < 0.3 ? 3 : 2])
      for (const [x, z] of [[5, 13], [11, 14], [15, 12]]) m.box(x - 1, 3, z, x + 1, 3, z + 1, glow(WISP[1])).set(x, 4, z, glow(WISP[2]))
      return m
    },
    cypress_knees() { // roots breaking out of the water
      const m = model()
      pool(m, MID, 10, 8.5, 7, 12)
      for (const [x, z, h, r] of [[6, 7, 6, 2.2], [12, 6, 4, 1.8], [14, 12, 7, 2.4], [7, 14, 3, 1.6], [10, 10, 5, 1.9]])
        m.turn(x, z, 0, h, (y) => r * (1 - (y / (h + 1)) ** 1.5) + 0.4, (a, y, c) => (y === h ? BARK[3] : bark(13)(a, y, c)))
      return m.tint((x, y, z) => y === 1 && grain(x, y, z, 14) < 0.6, MOSS[1])
    },
    cauldron() { // a hag's brew, still bubbling
      const m = model()
      for (const [x, z] of [[4, 6], [15, 6], [MID, 16]]) m.box(x, 0, z, x, 1, z, BARK[1])
      m.turn(MID, 10, 0, 0, 3, glow(FIRE[0])).set(9, 0, 10, glow(FIRE[1]))
      m.turn(MID, 10, 1, 6, (y) => 3.5 + Math.sin((y / 6.5) * Math.PI) * 2.4, (x, y, z) => IRON[y > 4 && grain(x, y, z, 19) < 0.3 ? 1 : 0])
      m.fill((x, y, z) => y === 7 && Math.abs(Math.hypot(x - MID, z - 10) - 5) < 0.75, IRON[1])
      m.turn(MID, 10, 6, 6, 4.4, (x, y, z) => glow(WISP[grain(x, 0, z, 15) < 0.2 ? 2 : grain(x, 1, z, 15) < 0.5 ? 1 : 0]))
      return m.set(8, 7, 9, glow(WISP[2])).set(11, 7, 11, glow(WISP[2]))
    },
    sunken_bones() {
      const m = model()
      m.ball(MID, 0, 10, 8.4, 1.6, 7, mottle(MUD, 1, 16))
      pool(m, 7, 13, 5, 3.5, 17)
      for (let i = 0; i < 5; i++) m.rod([5 + i * 2.6, 0, 7], [4 + i * 2.6, 4 - Math.abs(i - 2) * 0.6, 10], 0.6, 0.5, BONE[3 - (i % 2)])
      m.rod([4, 1, 7], [17, 1, 7], 0.8, 0.8, BONE[2])
      skull(m, 13, 0, 15)
      return m.tint((x, y, z) => y === 0 && grain(x, y, z, 18) < 0.3, MOSS[1])
    },
  }
}

const village = (p, c) => {
  const PLASTER = pal('#9a8c72', '#b8aa90', '#d0c4aa')
  const THATCH = pal('#5a3e18', '#7d5922', '#a0762c', '#c2983e')
  const SLATE = pal('#282e38', '#3c4554', '#546072', '#707e94')
  const TERRACOTTA = pal('#5e2218', '#873324', '#ad4632', '#cc5f44')
  const ARCANE_ROOF = pal('#1a224d', '#293878', '#3d54a6', '#5672cc')
  const ARCANE_GLOW = pal('#46b4ff', '#8ae0ff', '#e0faff')
  const STONE = pal('#3a3734', '#56524c', '#746e66', '#948e84', '#b4aea2')
  const WATER = pal('#1b5e70', '#2d8da0', '#58c4d4', '#b8f2fa')
  const FLOWER = pal('#c83a3a', '#e8d24a', '#e8e4dc')
  const BANNER_B = pal('#1e3478', '#2e4da8')
  const GOLD = pal('#b88926', '#e6b842')

  /** Shared 40x16x40 2x2 house builder; each house customizes roof, walls, trim and front facade details. */
  const buildHouse = (roofPal, seed, opts = {}) => {
    const m = model(SIZE * 2)
    const wallPal = opts.wallPal ?? PLASTER
    const [x0, x1, z0, z1] = [2, 37, 3, 35]
    // Stone foundation + walls
    m.box(x0, 0, z0, x1, 1, z1, mottle(STONE, 1, seed))
    m.box(x0, 2, z0, x1, 7, z1, mottle(wallPal, 1, seed + 1))
    // Corner and center vertical timber beams + top plate
    m.tint((x, y, z) => y >= 2 && y <= 7 && (y === 7
      || ((x === x0 || x === x1 || x === 19 || x === 20) && (z === z0 || z === z1))
      || ((z === z0 || z === z1) && (x === x0 + 1 || x === x1 - 1))), WOOD[1])
    // Door
    const dx = opts.doorX ?? 16
    m.box(dx, 1, z1, dx + 6, 6, z1, (x, y) => (x === dx || x === dx + 6 || y === 6 ? WOOD[0] : WOOD[x % 2 ? 2 : 1]))
    m.set(dx + 5, 3, z1, glow(GOLD[1]))
    // Windows
    const winGlow = opts.winGlow ?? FIRE
    for (const wx of opts.windows ?? [6, 28]) {
      m.box(wx, 3, z1, wx + 5, 5, z1, (x, y) =>
        (x === wx || x === wx + 5 || y === 3 || y === 5 ? WOOD[0] : glow(winGlow[y === 4 ? 1 : 0])))
    }
    // Roof (pitched gable or battlemented keep)
    if (opts.battlements) {
      m.box(x0 - 1, 8, z0 - 1, x1 + 1, 10, z1 + 1, mottle(STONE, 2, seed + 2))
      // Corner crenellations & sloped inner slate roof
      m.box(x0 + 2, 11, z0 + 2, x1 - 2, 13, z1 - 2, (x, y, z) => roofPal[clampIdx(1 + (grain(x, y, z, seed + 3) > 0.6 ? 1 : 0), roofPal.length - 1)])
      for (let x = x0 - 1; x <= x1 + 1; x += 4) {
        m.box(x, 11, z1, x + 1, 12, z1 + 1, STONE[3])
        m.box(x, 11, z0 - 1, x + 1, 12, z0, STONE[2])
      }
      for (let z = z0; z <= z1; z += 4) {
        m.box(x0 - 1, 11, z, x0, 12, z + 1, STONE[2])
        m.box(x1, 11, z, x1 + 1, 12, z + 1, STONE[3])
      }
    } else {
      for (let i = 0; i <= 7; i++) {
        const rz0 = Math.max(1, z0 - 2 + Math.floor(i * 1.8))
        const rz1 = Math.min(38, z1 + 2 - Math.floor(i * 1.8))
        const rx0 = opts.hip ? Math.min(18, 1 + i * 2) : 1
        const rx1 = opts.hip ? Math.max(21, 38 - i * 2) : 38
        if (rz0 <= rz1) {
          m.box(rx0, 8 + i, rz0, rx1, 8 + i, rz1, (x, y, z) => {
            const edge = z === rz0 || z === rz1 || x === rx0 || x === rx1
            const stripe = (x + z) % 4 === 0 ? -1 : 0
            return roofPal[clampIdx((edge ? 1 : 2) + stripe + (grain(x, y, z, seed + 4) > 0.65 ? 1 : 0), roofPal.length - 1)]
          })
        }
      }
    }
    opts.extra?.(m)
    return split2x2(m)
  }

  /** 2x2 monumental village square fountain (max 8 layers high so it never hides the hero behind it). */
  const fountain = () => {
    const m = model(SIZE * 2)
    const cx = 19.5, cz = 19.5
    // Carved stone basin + wide rim
    m.fill((x, y, z) => {
      const d = Math.hypot(x - cx, z - cz)
      return y <= 4 && d <= 16.5 && (y <= 1 || d >= 13.5)
    }, (x, y, z) => {
      const d = Math.hypot(x - cx, z - cz)
      if (y === 4) return mottle(STONE, d > 15 ? 4 : 3, 41)(x, y, z)
      return mottle(STONE, y === 0 ? 1 : 2, 42)(x, y, z)
    })
    // Shimmering water inside the basin
    m.fill((x, y, z) => y >= 1 && y <= 3 && Math.hypot(x - cx, z - cz) < 13.6, (x, y, z) => {
      const d = Math.hypot(x - cx, z - cz)
      const ring = Math.abs(d - 6.5) < 0.8 || Math.abs(d - 11) < 0.7
      if (y === 3 && ring) return glow(WATER[3])
      return y === 3 ? (grain(x, y, z, 43) > 0.7 ? glow(WATER[2]) : WATER[1]) : WATER[0]
    })
    // Central pedestal + upper bowl + bright water jets (layers 0..8)
    m.turn(cx, cz, 1, 5, (y) => (y <= 2 ? 4.2 : 2.6), mottle(STONE, 3, 44))
    m.turn(cx, cz, 5, 6, (y) => (y === 5 ? 5.6 : 6.0), (x, y, z) => (Math.hypot(x - cx, z - cz) < 4.5 && y === 6 ? glow(WATER[2]) : mottle(STONE, 4, 45)(x, y, z)))
    m.turn(cx, cz, 7, 8, (y) => (y === 7 ? 2.2 : 1.3), glow(WATER[3]))
    // 4 arching water jets pouring into the lower pool
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let i = 1; i <= 5; i++) {
        const y = i <= 2 ? 7 : i <= 4 ? 6 - (i - 2) : 4
        m.set(Math.round(cx + dx * (2 + i)), y, Math.round(cz + dz * (2 + i)), glow(WATER[i % 2 ? 3 : 2]))
      }
    }
    return split2x2(m)
  }

  const houses = {
    armory: buildHouse(SLATE, 60, {
      wallPal: pal('#7d6c58', '#96826b', '#ad9980'),
      doorX: 16,
      windows: [5, 29],
      extra(m) {
        // Stone chimney + iron shield mounted above the door + torch
        m.box(29, 10, 8, 33, 15, 12, mottle(STONE, 2, 65))
        m.box(17, 7, 36, 21, 9, 36, IRON[3]).set(19, 8, 36, GOLD[1])
        m.box(12, 2, 36, 12, 4, 36, WOOD[1]).set(12, 5, 36, glow(FIRE[1])).set(12, 6, 36, glow(FIRE[2]))
      },
    }),
    tower: buildHouse(ARCANE_ROOF, 70, {
      wallPal: STONE.slice(1, 4),
      hip: true,
      doorX: 17,
      windows: [6, 28],
      winGlow: ARCANE_GLOW,
      extra(m) {
        // Arcane crystal spire crowning the blue wizard roof + glowing rune above door
        m.box(18, 13, 18, 21, 14, 21, GOLD[1])
        m.box(19, 15, 19, 20, 15, 20, glow(ARCANE_GLOW[2]))
        m.box(19, 7, 36, 20, 7, 36, glow(ARCANE_GLOW[1]))
      },
    }),
    shop: buildHouse(TERRACOTTA, 80, {
      doorX: 7,
      windows: [18, 28],
      extra(m) {
        // Striped red & cream market awning extending over the front windows
        for (let z = 36; z <= 39; z++) {
          const y = z < 38 ? 6 : 5
          for (let x = 16; x <= 35; x++) m.set(x, y, z, ((x - 16) >> 1) % 2 === 0 ? TERRACOTTA[2] : PLASTER[2])
        }
        // Wooden support posts under the awning
        for (const x of [17, 34]) m.box(x, 0, 39, x, 4, 39, WOOD[2])
        // Hanging shop sign beside door
        m.box(14, 5, 36, 15, 6, 36, GOLD[1])
      },
    }),
    herbalist: buildHouse(THATCH, 90, {
      doorX: 16,
      windows: [5, 28],
      extra(m) {
        // Stone chimney + lush climbing ivy + flower boxes under windows
        m.box(7, 10, 7, 11, 15, 11, mottle(STONE, 2, 95))
        for (let y = 1; y <= 7; y++) {
          if (y % 2 === 0) m.set(3, y, 36, LEAF[2]).set(36, y, 36, LEAF[3])
          m.set(2, y, 35, LEAF[1]).set(37, y, 35, LEAF[2])
        }
        for (const wx of [5, 28]) {
          m.box(wx, 2, 36, wx + 5, 2, 36, WOOD[2])
          for (let x = wx + 1; x <= wx + 4; x++) m.set(x, 3, 36, x % 2 ? FLOWER[0] : FLOWER[1])
        }
      },
    }),
    guardhouse: buildHouse(SLATE, 100, {
      wallPal: STONE.slice(1, 4),
      battlements: true,
      doorX: 16,
      windows: [6, 28],
      extra(m) {
        // Royal blue & gold banners hanging beside the fortified gate + twin wall torches
        for (const bx of [13, 25]) {
          m.box(bx, 3, 36, bx + 1, 7, 36, (x, y) => (y === 5 ? GOLD[1] : BANNER_B[y % 2]))
          m.set(bx, 2, 36, BANNER_B[0])
        }
        for (const tx of [10, 29]) {
          m.set(tx, 6, 36, WOOD[1]).set(tx, 7, 36, glow(FIRE[1])).set(tx, 8, 36, glow(FIRE[2]))
        }
      },
    }),
  }

  const spread = (name, parts) => ({
    [`${name}_nw`]: () => parts.nw,
    [`${name}_ne`]: () => parts.ne,
    [`${name}_sw`]: () => parts.sw,
    [`${name}_se`]: () => parts.se,
  })

  const OAK_LEAF = pal('#142b0f', '#214518', '#336622', '#4c872f', '#6ba83e')
  const PINE_LEAF = pal('#0e241b', '#173b2c', '#23543e', '#347254', '#4d926c')
  const BERRY = pal('#a81a24', '#e0343e', '#ff8078', '#f0b838')

  /** Sculpted lush oak tree with flaring roots and sunlit multi-dome canopy. */
  const oak = (seed, withFruit = false) => {
    const m = model()
    // Flaring roots + sturdy bark trunk
    for (const [rx, rz] of [[5, 13], [14, 13], [6, 6], [13, 7]]) m.rod([MID, 2, MID], [rx, 0, rz], 1.5, 0.9, WOOD[1])
    m.turn(MID, MID, 0, 7, (y) => (y < 2 ? 3.2 - y * 0.4 : 2.1), (x, y, z) => WOOD[x < 9 ? 2 : x > 10 ? 0 : 1])
    // Multi-lobed leafy crown shaded by height + top-left sunlight
    const shade = (x, y, z) => {
      const sun = (y - 6) * 0.35 + (14 - x) * 0.14 + (12 - z) * 0.08 + (grain(x, y, z, seed) - 0.5) * 1.4
      return OAK_LEAF[clampIdx(Math.round(sun), OAK_LEAF.length - 1)]
    }
    m.ball(MID, 9.5, MID, 8.2, 4.6, 7.6, shade)
    m.ball(6.5, 10.5, 10.5, 5.2, 3.8, 5.0, shade)
    m.ball(13.2, 10.2, 8.8, 5.0, 3.6, 4.8, shade)
    m.ball(9.2, 12.6, 8.5, 5.4, 3.0, 5.0, shade)
    if (withFruit) {
      for (const [fx, fy, fz] of [[5, 9, 14], [12, 10, 15], [8, 12, 14], [15, 9, 12], [6, 13, 11], [13, 13, 10]])
        m.set(fx, fy, fz, glow(BERRY[1])).set(fx, fy + 1, fz, glow(BERRY[2]))
    }
    return m
  }

  /** Tall layered evergreen pine tree. */
  const pine = () => {
    const m = model()
    m.turn(MID, MID, 0, 5, (y) => (y < 1 ? 2.4 : 1.7), mottle(WOOD, 1, 15))
    const tiers = [[3, 8, 8.4], [6, 11, 6.6], [9, 14, 4.6], [13, 15, 2.2]]
    for (const [y0, y1, r0] of tiers) {
      m.turn(MID, MID, y0, y1, (y) => r0 * (1 - (y - y0) / (y1 - y0 + 1.4)), (x, y, z) => {
        const sun = (y - 3) * 0.22 + (12 - x) * 0.12 + (grain(x, y, z, 18) - 0.5) * 1.3
        return PINE_LEAF[clampIdx(Math.round(sun), PINE_LEAF.length - 1)]
      })
    }
    return m
  }

  /** Low shrub bursting with bright wild berries (height <= 8). */
  const berryBush = () => {
    const m = model()
    const shade = (x, y, z) => OAK_LEAF[clampIdx(Math.round(y * 0.45 + (12 - x) * 0.1 + (grain(x, y, z, 28) - 0.5) * 1.2), 4)]
    m.ball(8, 2.6, 10, 6.5, 4.2, 5.8, shade)
    m.ball(13, 2.4, 11, 5.2, 3.6, 5.0, shade)
    m.ball(10, 4.4, 9, 4.6, 3.0, 4.2, shade)
    for (const [x, y, z, c] of [[5, 4, 14, 1], [8, 5, 15, 2], [11, 3, 16, 1], [15, 4, 14, 3], [13, 6, 12, 1], [7, 6, 11, 3], [10, 7, 10, 2]])
      m.set(x, y, z, glow(BERRY[c]))
    return m
  }

  /** Mossy fallen timber log with dark hollow end and woodland mushrooms (height <= 7). */
  const fallenLog = () => {
    const m = model()
    m.fill((x, y, z) => x >= 2 && x <= 17 && Math.hypot(y - 2.6, z - 10 + (x - 10) * 0.15) <= 3.1, (x, y, z) => {
      if (x === 2 || x === 17) return Math.hypot(y - 2.6, z - 10 + (x - 10) * 0.15) < 1.8 ? pal('#b89464')[0] : WOOD[0]
      if (y >= 4 && grain(x, y, z, 36) < 0.42) return OAK_LEAF[grain(x, y, z, 37) > 0.5 ? 3 : 2]
      return WOOD[y > 4 ? 3 : (y + z) % 3 === 0 ? 0 : 2]
    })
    // Tiny woodland mushrooms sprouting from the mossy bark
    for (const [mx, my, mz] of [[6, 5, 10], [13, 4, 12], [10, 6, 9]]) {
      m.set(mx, my, mz, pal('#dfd6c2')[0]).box(mx - 1, my + 1, mz, mx + 1, my + 1, mz, pal('#c8382c')[0])
    }
    return m
  }

  return {
    oak_tree: () => oak(11, false),
    pine_tree: pine,
    fruit_tree: () => oak(19, true),
    bush: p.bush,
    berry_bush: berryBush,
    fallen_log: fallenLog,
    stump: p.stump,
    supplies: c.supplies,
    lantern() { // timber lamp post with hanging warm lantern
      const m = model()
      m.box(7, 0, 7, 11, 1, 11, mottle(STONE, 1, 25))
      m.box(8, 2, 8, 10, 14, 10, mottle(WOOD, 1, 26))
      m.box(8, 13, 8, 14, 14, 10, WOOD[2])
      m.box(13, 12, 9, 13, 12, 9, IRON[2])
      m.box(12, 8, 8, 14, 11, 10, (x, y) => (y === 8 || y === 11 ? IRON[1] : glow(FIRE[y === 10 ? 2 : 1])))
      return m
    },
    ...spread('fountain', fountain()),
    ...spread('armory', houses.armory),
    ...spread('tower', houses.tower),
    ...spread('shop', houses.shop),
    ...spread('herbalist', houses.herbalist),
    ...spread('guardhouse', houses.guardhouse),
  }
}
const clampIdx = (v, max) => Math.max(0, Math.min(max, v))

const p = plateau()
const c = cave()
export const PROPS = {
  cave: c,
  crypt: crypt(),
  plateau: p,
  inferno: inferno(),
  swamp: swamp(),
  village: village(p, c),
}
