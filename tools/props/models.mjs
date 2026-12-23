// The props of each theme. Tall ones stand against a north wall; low ones (up to 8 layers) go anywhere.
import { pal } from '../terrains/lib.mjs'
import { glow, grain, MID, model, mottle } from './voxel.mjs'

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

const village = (p, c) => {
  const PLASTER = pal('#9a8c72', '#b8aa90', '#d0c4aa')
  const THATCH = pal('#5a3e18', '#7d5922', '#a0762c', '#c2983e')
  const STONE = pal('#46423d', '#625c55', '#827b72')
  return {
    tree: p.tree,
    bush: p.bush,
    well: p.well,
    supplies: c.supplies,
    cottage() { // timber-framed cottage with pitched thatched roof, stone chimney and warm lit window
      const m = model()
      m.box(2, 0, 4, 17, 1, 15, mottle(STONE, 1, 21)) // stone foundation
      m.box(2, 2, 4, 17, 7, 15, mottle(PLASTER, 1, 22)) // plaster walls
      // Corner timbers and top beam
      m.tint((x, y, z) => y >= 2 && y <= 7 && (y === 7 || ((x === 2 || x === 17) && (z === 4 || z === 15))), WOOD[1])
      // Wooden door (left front) and warm glowing window (right front)
      m.box(4, 1, 15, 7, 5, 15, (x, y) => (x === 4 || x === 7 || y === 5 ? WOOD[0] : WOOD[2]))
      m.set(6, 3, 15, glow(FIRE[1]))
      m.box(11, 3, 15, 14, 5, 15, (x, y) => (x === 11 || x === 14 || y === 3 || y === 5 ? WOOD[0] : glow(FIRE[y === 4 ? 1 : 0])))
      // Pitched thatched roof (layers 8..14)
      for (let i = 0; i <= 6; i++) {
        const z0 = 3 + Math.floor(i * 0.85), z1 = 16 - Math.floor(i * 0.85)
        if (z0 <= z1) m.box(1, 8 + i, z0, 18, 8 + i, z1, (x, y, z) => THATCH[clampIdx((z === z0 || z === z1 ? 1 : 2) + (grain(x, y, z, 23) > 0.65 ? 1 : 0), 3)])
      }
      // Stone chimney on the right slope
      m.box(13, 10, 6, 15, 15, 8, mottle(STONE, 1, 24)).box(14, 15, 7, 14, 15, 7, pal('#1a1614')[0])
      return m
    },
    lantern() { // timber lamp post with hanging warm lantern
      const m = model()
      m.box(7, 0, 7, 11, 1, 11, mottle(STONE, 1, 25)) // stone base
      m.box(8, 2, 8, 10, 14, 10, mottle(WOOD, 1, 26)) // wooden post
      m.box(8, 13, 8, 14, 14, 10, WOOD[2]) // top arm
      m.box(13, 12, 9, 13, 12, 9, IRON[2]) // hook
      m.box(12, 8, 8, 14, 11, 10, (x, y, z) => (y === 8 || y === 11 ? IRON[1] : glow(FIRE[y === 10 ? 2 : 1])))
      return m
    },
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
  village: village(p, c),
}
