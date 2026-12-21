import { describe, it, expect } from 'vitest'
import { generateDungeon, type GenInput } from '../../src/core/dungeon/generate'
import { computeWallSprites } from '../../src/core/dungeon/walls'
import { key } from '../../src/core/types'

const base = (number: number, seed = 1): GenInput => ({ number, area: 1, playerLevel: 1, learnedSkills: [], seed })

describe('generateDungeon', () => {
  it('is deterministic per seed and differs across seeds', () => {
    expect(generateDungeon(base(2, 42))).toEqual(generateDungeon(base(2, 42)))
    expect(generateDungeon(base(2, 42)).tiles).not.toEqual(generateDungeon(base(2, 43)).tiles)
  })

  it('creates roomCount*3 monsters with roomCount in {7,9,11,13}', () => {
    for (let s = 1; s <= 15; s++) {
      const d = generateDungeon(base(1, s))
      expect([21, 27, 33, 39]).toContain(d.monsters.length)
      expect(d.monsters.map((m) => m.id)).toEqual(d.monsters.map((_, i) => `m${i}`))
    }
  })

  it('places everything on distinct walkable cells', () => {
    for (let s = 1; s <= 15; s++) {
      for (const n of [1, 2, 6 + 1, 10]) {
        const d = generateDungeon(base(n, s))
        const cells = [
          key(d.playerStart), key(d.portal),
          ...d.monsters.map((m) => key(m.pos)),
          ...d.npcs.map((x) => key(x.pos)),
          ...Object.keys(d.items),
        ]
        expect(new Set(cells).size).toBe(cells.length)
        for (const k of cells) {
          const [r, c] = k.split('_').map(Number)
          expect(d.tiles[r][c]).not.toBe(1)
        }
        expect(d.tiles[d.portal.r][d.portal.c]).toBe('P')
      }
    }
  })

  it('follows the npc schedule', () => {
    for (let n = 1; n <= 13; n++) {
      const d = generateDungeon(base(n === 6 || n === 12 ? n + 1 : n, 5))
      const num = d.number
      const types = d.npcs.map((x) => x.type)
      expect(types.includes('merchant')).toBe(num % 2 === 0)
      expect(types.includes('chest')).toBe(num % 2 === 0)
      expect(types.includes('zombie')).toBe([1, 7, 13].includes(num))
      expect(types.includes('necromancer')).toBe(true)
      expect(types.includes('viking')).toBe(num % 3 === 0)
      expect(types.includes('monk')).toBe(num % 5 === 0)
    }
  })

  it('puts the zombie on a free cell next to the start', () => {
    for (let s = 1; s <= 20; s++) {
      const d = generateDungeon(base(1, s))
      const z = d.npcs.find((x) => x.type === 'zombie')!
      expect(Math.abs(z.pos.r - d.playerStart.r) + Math.abs(z.pos.c - d.playerStart.c)).toBe(1)
    }
  })

  it('merchant stock', () => {
    const d = generateDungeon({ ...base(2, 3), learnedSkills: [] })
    const m = d.npcs.find((x) => x.type === 'merchant')!
    expect(m.items!.slice(0, 3)).toEqual(['potion', 'bigPotion', 'key'])
    expect(m.items).toHaveLength(9)
    expect(m.skills).toHaveLength(1)
  })

  it('generates the boss room', () => {
    const d = generateDungeon({ number: 6, area: 1, playerLevel: 1, learnedSkills: [], seed: 9 })
    expect(d.bossId).toBe('boss_1')
    expect(d.tiles[1][1]).toBe('P')
    expect(d.portal).toEqual({ r: 1, c: 1 })
    expect(d.playerStart).toEqual({ r: 6, c: 2 })
    expect(d.monsters).toEqual([{ id: 'm0', pos: { r: 4, c: 2 }, kind: 'boss_1', level: 1, damage: 0, alive: true }])
    expect(d.items).toEqual({ '1_3': 'bigPotion' })
  })
})

describe('computeWallSprites', () => {
  it('3x3 with central wall surrounded by floor', () => {
    const s = computeWallSprites([[0, 0, 0], [0, 1, 0], [0, 0, 0]])
    expect(s['1_1'].imageWall).toBe('_nesw')
  })
})
