import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { generateDungeon } from '../../src/core/dungeon/generate'
import { key } from '../../src/core/types'
import { dungeonSkin, FLOOR_SKINS, MOTIFS, WALL_SUFFIXES, WALL_VARIANTS } from '../../src/game/render/skin'

const make = (seed: number, number = 1) => generateDungeon({ number, area: 1, playerLevel: 1, learnedSkills: [], seed })
const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1)
/** Width and height from a PNG's header, in tiles. */
const tiles = (file: string) => {
  const png = readFileSync(`public/assets/terrains/${file}.png`)
  return [png.readUInt32BE(16) / 20, png.readUInt32BE(20) / 20]
}

describe('dungeonSkin', () => {
  it('is always the same for a dungeon and changes with the seed', () => {
    expect(dungeonSkin(make(7))).toEqual(dungeonSkin(make(7)))
    expect(dungeonSkin(make(7))).not.toEqual(dungeonSkin(make(8)))
  })

  it.each([['mazes', 1], ['boss rooms', 6]])('dresses every cell of %s except the portal', (_name, number) => {
    const frames = new Set(FLOOR_SKINS.map((f) => `${f.sheet}:${f.frame}`))
    for (const seed of SEEDS) {
      const d = make(seed, number)
      const { floors, walls } = dungeonSkin(d)
      d.tiles.forEach((row, r) => row.forEach((tile, c) => {
        const floor = floors.get(key({ r, c }))
        const wall = walls.get(key({ r, c }))
        expect(wall !== undefined).toBe(tile === 1)
        expect(floor !== undefined).toBe(tile !== 1 && tile !== 'P')
        if (floor) expect(frames).toContain(`${floor.sheet}:${floor.frame}`)
        if (wall !== undefined) expect(wall).toBeLessThan(WALL_VARIANTS)
      }))
    }
  })

  it('draws large motifs whole, on plain floor', () => {
    for (const seed of SEEDS) {
      const d = make(seed)
      const { floors } = dungeonSkin(d)
      const count = new Map<number, number>()
      for (const [k, f] of floors) {
        if (f.sheet !== 'motifs') continue
        const [r, c] = k.split('_').map(Number)
        expect(d.tiles[r][c]).toBe(0)
        count.set(f.frame, (count.get(f.frame) ?? 0) + 1)
      }
      expect(count.size).toBeGreaterThan(0)
      for (const { size, col } of MOTIFS) {
        const parts = Array.from({ length: size * size }, (_, i) => count.get(Math.floor(i / size) * 10 + col + (i % size)) ?? 0)
        expect(new Set(parts).size).toBe(1)
      }
    }
  })

  it('never repeats a striking wall side by side', () => {
    for (const seed of SEEDS) {
      const { walls } = dungeonSkin(make(seed))
      for (const [k, v] of walls) {
        const [r, c] = k.split('_').map(Number)
        if (v >= 2) expect(walls.get(key({ r, c: c + 1 }))).not.toBe(v)
      }
    }
  })

  it.each(['cave', 'crypt', 'plateau', 'inferno'])('matches the size of the %s sheets', (theme) => {
    expect(tiles(`${theme}/floors`)).toEqual([6, 4])
    expect(tiles(`${theme}/walls`)).toEqual([WALL_SUFFIXES.length, WALL_VARIANTS])
    expect(tiles(`${theme}/motifs`)).toEqual([10, 3])
  })
})
