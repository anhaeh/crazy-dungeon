import { describe, expect, it } from 'vitest'
import type { GameState, Tile } from '../../src/core/types'
import { DEPTH, fogDistance, coveringWalls, floorShadows, raisedFacePieces, rowDepth, shadowVisible, WALL_H, wallDepth, wallPieces } from '../../src/game/render/relief'

const TILE = 20

describe('wallPieces', () => {
  it.each([true, false])('covers the raised wall without gaps or overlaps (south face: %s)', (southFace) => {
    let y = -WALL_H
    for (const p of wallPieces(southFace)) {
      expect(p.dy + p.srcY).toBe(y)
      expect(p.srcY + p.srcH).toBeLessThanOrEqual(TILE)
      y += p.srcH
    }
    // Without a south face the wall below, raised too, covers the rest.
    expect(y).toBe(southFace ? TILE : TILE - WALL_H)
  })

  it('marks as cap only the strip over the cell to the north', () => {
    const caps = wallPieces(true).filter((p) => p.cap)
    expect(caps).toEqual([{ dy: -WALL_H, srcY: 0, srcH: WALL_H, cap: true }])
  })

  it('raises the front by repeating its first rows, then drawing the whole face', () => {
    const pieces = raisedFacePieces()
    expect(pieces).toEqual([
      { srcY: 12, srcH: WALL_H },
      { srcY: 12, srcH: TILE - 12 },
    ])
    expect(pieces.reduce((n, p) => n + p.srcH, 0)).toBe(TILE - 12 + WALL_H)
  })
})

describe('depth', () => {
  it('draws a wall over the entities behind it and under the ones in front', () => {
    expect(wallDepth(5)).toBeGreaterThan(rowDepth(4) + 0.0005) // hero offset
    expect(wallDepth(5)).toBeLessThan(rowDepth(5) - 0.0001) // item offset
  })

  it('draws the target outline on the floor, under everyone standing in any row', () => {
    expect(DEPTH.select).toBeGreaterThan(DEPTH.shadow)
    expect(DEPTH.select).toBeLessThan(wallDepth(0))
  })
})

describe('coveringWalls', () => {
  const state = (over: Partial<GameState> = {}, dungeon = {}) => ({
    player: { pos: { r: 0, c: 0 } }, fogEnabled: false, discovered: new Set<string>(),
    dungeon: {
      tiles: [[0, 0, 0, 0, 0], [1, 1, 1, 1, 0]] as Tile[][],
      monsters: [{ pos: { r: 0, c: 1 }, alive: true }], npcs: [{ pos: { r: 0, c: 2 } }], items: {}, ...dungeon,
    },
    ...over,
  }) as unknown as GameState

  it('returns the walls south of the hero, monsters, NPCs and items', () => {
    expect(coveringWalls(state({}, { items: { '0_3': 'x' } }))).toEqual(new Set(['1_0', '1_1', '1_2', '1_3']))
  })

  it('ignores floor cells, the map edge and dead monsters', () => {
    const s = state({}, { monsters: [{ pos: { r: 0, c: 1 }, alive: false }], npcs: [{ pos: { r: 1, c: 4 } }], items: { '0_4': 'x' } })
    expect(coveringWalls(s)).toEqual(new Set(['1_0']))
  })

  it('does not reveal what is still under fog', () => {
    expect(coveringWalls(state({ fogEnabled: true, discovered: new Set(['0_0']) }))).toEqual(new Set(['1_0']))
  })
})

describe('shadowVisible', () => {
  const s = (...seen: string[]) => ({ fogEnabled: true, discovered: new Set(seen), dungeon: { tiles: [[1], [0]] } }) as unknown as GameState
  it('needs both the floor and the wall discovered', () => {
    expect(shadowVisible(s('0_0', '1_0'), { r: 1, c: 0 }, { r: 0, c: 0 })).toBe(true)
    expect(shadowVisible(s('1_0'), { r: 1, c: 0 }, { r: 0, c: 0 })).toBe(false)
    expect(shadowVisible(s('0_0'), { r: 1, c: 0 }, { r: 0, c: 0 })).toBe(false)
  })
})

describe('floorShadows', () => {
  const tiles: Tile[][] = [[1, 1], [1, 0], [0, 0]]
  it('shades floor next to a wall on the north or west', () => {
    expect(floorShadows(tiles, { r: 1, c: 1 })).toEqual({ north: true, west: true })
    expect(floorShadows(tiles, { r: 2, c: 0 })).toEqual({ north: true, west: false })
    expect(floorShadows(tiles, { r: 2, c: 1 })).toEqual({ north: false, west: false })
  })
})

describe('fogDistance', () => {
  // 7×7 map, all floor, seen from the middle: a 5×5 square without its corners
  const state = (fogEnabled = true) => {
    const discovered = new Set<string>()
    for (let r = 1; r <= 5; r++) for (let c = 1; c <= 5; c++) if (Math.abs(r - 3) * Math.abs(c - 3) < 4) discovered.add(`${r}_${c}`)
    return { dungeon: { tiles: Array.from({ length: 7 }, () => Array(7).fill(0)) }, discovered, fogEnabled } as unknown as GameState
  }
  it('grows from the edge of what is discovered up to the hero', () => {
    const at = (r: number, c: number) => fogDistance(state(), { r, c }, 3)
    expect([at(0, 3), at(1, 3), at(2, 3), at(3, 3)]).toEqual([0, 1, 2, 3])
    expect(at(2, 2)).toBe(2) // next to an undiscovered corner only diagonally
  })
  it('is the maximum everywhere once the fog is gone, also next to the end of the map', () => {
    expect(fogDistance(state(false), { r: 0, c: 0 }, 3)).toBe(3)
  })
})
