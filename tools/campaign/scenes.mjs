// Voxel dioramas for the campaign territory select. Composition follows the territory kit:
// a square raised plot, the landmark toward the back, a lit window or fire, and a path of slabs.
import { pal } from '../terrains/lib.mjs'
import { glow, grain, model, mottle } from '../props/voxel.mjs'

const SIZE = 32, LAYERS = 24
const scene = () => model(SIZE, LAYERS)
const speck = (base, seed) => (x, y, z) => base[Math.min(base.length - 1, Math.floor(grain(x, y, z, seed) * base.length))]

const GRASS = pal('#24501c', '#347028', '#4a9434', '#6cb848')
const EARTH = pal('#3a342c', '#52483c', '#6a5c4c')
const STONE = pal('#5a564e', '#7a756a', '#9a9488', '#c4beb0')
const SLATE = pal('#2a3144', '#3d4a68', '#5670a0', '#7a9ad0')
const WOOD = pal('#3a2414', '#5a3a1c', '#7a5428', '#9a7040')
const THATCH = pal('#6a5428', '#8a7040', '#b09458')
const WATER = pal('#1a6a88', '#2a9ab8', '#5ad0e0', '#b8f0f4')
const SNOW = pal('#8aa8c4', '#c4d8ec', '#e8f2fa', '#ffffff')
const PINE = pal('#163820', '#246034', '#348048')
const MUD = pal('#2c2818', '#443c24', '#5c5230')
const BOG = pal('#1a5a62', '#2a8490', '#3eb0b4')
const ASH = pal('#2a282c', '#444046', '#625c64', '#847c84')
const LAVA = pal('#a02808', '#e84810', '#ff8a28', '#ffd070')
const FLAME = pal('#e07018', '#ffb43c', '#fff0b0')
const LEAF = pal('#1e4a18', '#2e6a22', '#449434', '#62b848')
const MOSS = pal('#2a5a24', '#3e7a30', '#58a040')

/** Square plot: earth sides and a painted top, like the kit dioramas. */
function plot(m, top, side = EARTH) {
  m.box(1, 0, 1, 30, 2, 30, speck(side, 1))
  m.box(1, 3, 1, 30, 3, 30, speck(top, 2))
  return m
}

function slabs(m, cells, stone = STONE) {
  for (const [x, z] of cells) m.box(x, 4, z, x + 1, 4, z + 1, stone[2])
}

function window(m, x, y, z) {
  m.set(x, y, z, glow(FLAME[1]))
  m.set(x, y + 1, z, glow(FLAME[2]))
}

function house(m, x, z, w, d, wall, roof, tall = 5) {
  m.box(x, 4, z, x + w, 3 + tall, z + d, speck(wall, 3))
  for (let i = 0; i <= Math.ceil(d / 2); i++) {
    m.box(x - 1, 4 + tall + i, z + i, x + w + 1, 4 + tall + i, z + d - i, roof[Math.min(roof.length - 1, 1 + (i % 2))])
  }
  m.box(x + Math.floor(w / 2), 4, z + d, x + Math.floor(w / 2), 6, z + d, WOOD[1])
  window(m, x + 1, 6, z + d)
  if (w > 4) window(m, x + w - 1, 6, z + d)
}

function tree(m, x, z, leaves = LEAF, h = 7) {
  m.box(x, 4, z, x + 1, 3 + h, z + 1, WOOD[1])
  m.ball(x + 0.5, 5 + h, z + 0.5, 3.4, 3.2, 3.4, mottle(leaves, 2, x + z))
}

function pine(m, x, z) {
  m.box(x, 4, z, x, 7, z, WOOD[0])
  m.turn(x, z, 6, 8, 3.2, mottle(PINE, 1, 4))
  m.turn(x, z, 8, 9, 3.4, mottle(SNOW, 2, 5))
  m.turn(x, z, 10, 12, 2.2, mottle(PINE, 1, 6))
  m.turn(x, z, 12, 13, 2.4, mottle(SNOW, 2, 7))
  m.turn(x, z, 14, 16, 1.2, mottle(SNOW, 3, 8))
}

function fountain(m, x, z, rim = STONE) {
  m.turn(x, z, 4, 5, 3.4, rim[2])
  m.turn(x, z, 5, 5, 2.4, glow(WATER[1]))
  m.box(x, 6, z, x, 8, z, rim[3])
  m.set(x, 9, z, glow(WATER[2]))
}

function fence(m, x0, z0, x1, z1) {
  for (let x = x0; x <= x1; x += 2) { m.box(x, 4, z0, x, 6, z0, WOOD[1]); m.box(x, 4, z1, x, 6, z1, WOOD[1]) }
  m.box(x0, 5, z0, x1, 5, z0, WOOD[2])
  m.box(x0, 5, z1, x1, 5, z1, WOOD[2])
}

function flamePost(m, x, z) {
  m.box(x, 4, z, x, 7, z, STONE[1])
  m.set(x, 8, z, glow(FLAME[1]))
  m.set(x, 9, z, glow(FLAME[2]))
}

export const SCENES = {
  village() {
    const m = plot(scene(), GRASS)
    house(m, 4, 5, 8, 6, STONE, SLATE, 5)
    house(m, 20, 7, 6, 5, WOOD, THATCH, 4)
    tree(m, 15, 4, LEAF, 8)
    fountain(m, 15, 18)
    slabs(m, [[8, 16], [12, 16], [16, 14], [18, 18], [12, 20], [20, 16]])
    fence(m, 3, 26, 9, 26)
    m.set(6, 4, 22, pal('#f4f0e0', '#e8c040')[0])
    m.set(24, 4, 24, pal('#f4f0e0')[0])
    return m
  },
  swamp() {
    const m = plot(scene(), MUD, pal('#2a2e28', '#3c4438', '#52584a'))
    m.box(8, 3, 10, 22, 3, 26, speck(BOG, 6))
    m.tint((x, y, z) => y === 3 && x >= 8 && x <= 22 && z >= 10 && z <= 26, speck(BOG, 6))
    for (const [x, z] of [[11, 16], [14, 20], [18, 14], [16, 23]]) m.box(x, 4, z, x + 1, 4, z + 1, pal('#6aaa38', '#8acc48')[0])
    // Dead tree with hanging moss, back left.
    m.rod([6, 4, 8], [8, 16, 6], 1.3, 0.5, WOOD[0])
    m.rod([8, 12, 6], [3, 15, 4], 0.6, 0.2, WOOD[0])
    m.rod([8, 13, 6], [12, 16, 9], 0.5, 0.2, WOOD[1])
    for (const [x, y, z] of [[4, 12, 5], [5, 10, 5], [11, 13, 8], [12, 11, 9]]) m.set(x, y, z, MOSS[1])
    house(m, 20, 4, 7, 5, pal('#6a6860', '#8a8680', '#b0aca4'), MOSS, 4)
    // Boardwalk over the water.
    for (const x of [10, 14, 18]) { m.box(x, 4, 22, x + 2, 4, 24, WOOD[2]); m.box(x, 4, 22, x, 6, 22, WOOD[0]); m.box(x + 2, 4, 24, x + 2, 6, 24, WOOD[0]) }
    for (const [x, z, h] of [[4, 18, 5], [5, 22, 4], [26, 16, 5], [27, 20, 6], [25, 24, 4]]) {
      m.box(x, 4, z, x, 3 + h, z, pal('#6a8a28', '#8aaa38')[1])
      m.set(x, 4 + h, z, pal('#c47828', '#e0a040')[1])
    }
    window(m, 23, 6, 9)
    return m
  },
  crypt() {
    const m = plot(scene(), GRASS)
    house(m, 16, 4, 9, 7, STONE, SLATE, 6)
    m.box(19, 4, 11, 21, 8, 11, pal('#1a1008')[0])
    window(m, 20, 6, 11)
    m.box(20, 12, 7, 20, 14, 7, STONE[3])
    m.box(19, 13, 7, 21, 13, 7, STONE[3])
    m.rod([6, 4, 6], [7, 14, 5], 1.1, 0.4, WOOD[0])
    m.rod([7, 11, 5], [3, 14, 3], 0.5, 0.2, WOOD[0])
    m.rod([7, 12, 5], [11, 15, 8], 0.5, 0.2, WOOD[1])
    for (const [x, z] of [[6, 16], [10, 20], [24, 16], [27, 20]]) {
      m.box(x, 4, z, x + 1, 8, z, STONE[2])
      m.box(x, 8, z, x + 1, 9, z, STONE[3])
    }
    slabs(m, [[12, 16], [16, 16], [18, 18], [14, 20], [18, 22], [14, 24]])
    flamePost(m, 13, 13)
    flamePost(m, 26, 13)
    for (const [x, z] of [[4, 24], [8, 26], [22, 26], [27, 24]]) {
      m.box(x, 4, z, x, 6, z, pal('#1a1a1e')[0])
      m.box(x + 2, 4, z, x + 2, 6, z, pal('#1a1a1e')[0])
      m.box(x, 6, z, x + 2, 6, z, pal('#2a2a30')[0])
    }
    return m
  },
  frozen_village() {
    const m = plot(scene(), SNOW, pal('#6a86a4', '#8aa4c0', '#c4d6e8'))
    house(m, 4, 5, 8, 6, WOOD, SLATE, 5)
    m.tint((x, y, z) => y >= 10 && x >= 3 && x <= 13 && z >= 4 && z <= 12, speck(SNOW, 9))
    house(m, 19, 7, 7, 5, WOOD, SNOW, 4)
    fountain(m, 15, 18, pal('#7a90a8', '#a8c0d4', '#d0e0ee', '#f0f6fa'))
    slabs(m, [[8, 16], [12, 18], [18, 16], [20, 20], [11, 22]])
    pine(m, 15, 4)
    pine(m, 27, 6)
    pine(m, 4, 20)
    fence(m, 22, 24, 28, 24)
    fence(m, 3, 26, 8, 26)
    return m
  },
  ashen_town() {
    const m = plot(scene(), ASH, ASH)
    house(m, 4, 4, 8, 6, ASH, pal('#1c1a1e', '#2e2c32', '#444048'), 5)
    house(m, 16, 5, 7, 5, ASH, pal('#1c1a1e', '#2e2c32', '#444048'), 4)
    // Lava cutting the front-right of the plot, with a chimney smoking over it.
    m.fill((x, y, z) => y === 3 && ((x > 18 && z > 16) || (x > 22 && z > 10)), (x, y, z) => glow(speck(LAVA, 8)(x, y, z)))
    m.box(24, 4, 6, 26, 14, 8, speck(ASH, 4))
    m.set(25, 15, 7, glow(LAVA[2]))
    m.ball(25, 18, 7, 2.2, 2.4, 2.2, pal('#6a6668', '#8a8688', '#b0acae')[1])
    m.ball(26, 21, 6, 1.6, 1.6, 1.6, pal('#8a8688', '#b0acae')[1])
    for (const [x, z] of [[6, 16], [10, 18], [8, 22], [14, 20]]) m.box(x, 4, z, x, 7, z, pal('#1a181c')[0])
    for (const [x, z] of [[12, 14], [16, 24], [20, 12]]) m.set(x, 4, z, glow(LAVA[2]))
    return m
  },
  ruins() {
    const m = plot(scene(), GRASS)
    const arch = (x, z, h = 10) => {
      m.box(x, 4, z, x + 1, 3 + h, z + 1, speck(STONE, 4))
      m.box(x + 6, 4, z, x + 7, 3 + h, z + 1, speck(STONE, 5))
      m.box(x, 3 + h, z, x + 7, 4 + h, z + 1, STONE[2])
      m.tint((a, y, c) => y > 3 + h - 2 && a >= x && a <= x + 7, MOSS[1])
    }
    arch(3, 6, 9)
    arch(18, 5, 11)
    m.box(14, 4, 12, 15, 8, 13, speck(STONE, 6))
    m.fill((x, y, z) => y === 3 && x >= 10 && x <= 20 && z >= 16 && z <= 24, speck(WATER, 7))
    m.tint((x, y, z) => y === 3 && x >= 10 && x <= 20 && z >= 16 && z <= 24, glow(WATER[1]))
    for (const [x, z] of [[8, 18], [9, 22], [21, 17], [22, 21], [12, 15], [18, 25]]) m.box(x, 4, z, x + 1, 5, z + 1, speck(STONE, 3))
    slabs(m, [[12, 12], [16, 13], [14, 26]])
    m.set(5, 4, 24, pal('#e0c040')[0])
    m.set(26, 4, 22, pal('#e0c040')[0])
    m.tint((x, y) => y === 3 && grain(x, y, 0, 3) > 0.82, MOSS[2])
    return m
  },
}
