import { describe, expect, it } from 'vitest'
import { cameraOffset, FACE_ROW, fogRange, FOV, inLineWithFloor, PITCH, PX_H, roofKey, STAR_Y, starZone, WALL_H, wallCutout, wallFaces } from '../../src/game/render3d/geometry'
import type { Tile } from '../../src/core/types'
import { WALL_H as RELIEF_WALL_H } from '../../src/game/render/relief'
import { TILE, TILES_ACROSS } from '../../src/game/zoom'

describe('3D view geometry', () => {
  it.each([[412, 860], [412, 780], [768, 1024]])('shows 8 tiles across at %ix%i, from a 50° pitch', (w, h) => {
    const { y, z } = cameraOffset(w, h)
    expect(TILES_ACROSS).toBe(8)
    expect(2 * Math.hypot(y, z) * Math.tan((FOV * Math.PI) / 360) * (w / h)).toBeCloseTo(8)
    expect(Math.atan2(y, z)).toBeCloseTo(PITCH)
    expect(PITCH).toBeCloseTo((50 * Math.PI) / 180)
  })
  it('matches the 2D raised wall front face proportion while leaving characters behind it mostly visible', () => {
    expect(PX_H * Math.cos(PITCH)).toBeCloseTo(1 / TILE)
    expect(WALL_H * Math.cos(PITCH)).toBeCloseTo((TILE - FACE_ROW + RELIEF_WALL_H) / TILE)
    expect(WALL_H).toBeLessThan(Math.tan(PITCH))
  })
  it('moves something raised so the camera sees it over the middle of its own cell', () => {
    const { y, z } = cameraOffset(412, 860) // from the centre of the cell to the camera
    const h = 0.62
    expect(inLineWithFloor(h) / h).toBeCloseTo(z / y)
  })
  it('names a roof by its open sides and corner dots', () => {
    expect(roofKey()).toBe('top|')
    expect(roofKey({ imageWall: '_ns', dotClass: 'ew', diagonalClass: 'e' })).toBe('top_ns|ew')
  })
  it.each([[390, 844], [768, 1024], [844, 390]])('covers with stars everything the camera sees, one step ahead included, at %ix%i', (w, h) => {
    const cam = cameraOffset(w, h)
    const zone = starZone(0, 0, w, h)
    const half = Math.tan((FOV * Math.PI) / 360)
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      // the ray through a corner of the screen, down to the height of the stars, which is the one the camera looks at
      const ray = {
        x: sx * half * (w / h),
        y: -Math.sin(PITCH) + sy * half * Math.cos(PITCH),
        z: -Math.cos(PITCH) - sy * half * Math.sin(PITCH),
      }
      const t = cam.y / -ray.y
      expect(Math.abs(ray.x * t)).toBeLessThan(zone.w / 2 - 1)
      expect(Math.abs(cam.z + ray.z * t - zone.z)).toBeLessThan(zone.d / 2 - 1)
    }
  })
  it('floats the stars halfway up the walls', () => expect(STAR_Y).toBeCloseTo(WALL_H / 2))
  it('moves the stars\' zone with the hero', () => {
    const at = starZone(0, 0, 390, 844)
    expect(starZone(5, 7, 390, 844)).toEqual({ ...at, x: at.x + 5, z: at.z + 7 })
  })
  it.each([[390, 844], [768, 1024], [844, 390]])('darkens the far end of the view, never fully, and not the hero\'s surroundings at %ix%i', (w, h) => {
    const cam = cameraOffset(w, h)
    const { near, far } = fogRange(w, h)
    const fog = (distance: number) => Math.min(1, Math.max(0, (distance - near) / (far - near)))
    const top = PITCH - (FOV * Math.PI) / 360 // how far below the horizon the top edge of the screen looks
    expect(fog(Math.hypot(cam.y, cam.z))).toBe(0)
    expect(fog(cam.y / Math.sin(top))).toBeCloseTo(0.6)
  })
})

describe('wallFaces', () => {
  const tiles: Tile[][] = [
    [1, 1, 1],
    [1, 1, 0],
    [1, 1, 1],
  ]

  it('has no face against another wall: the block is solid even while that wall is fogged', () => {
    expect(wallFaces(tiles, { r: 1, c: 1 })).toEqual({ right: true, left: false, front: false })
  })

  it('keeps the faces at the edge of the map', () => {
    expect(wallFaces(tiles, { r: 2, c: 0 })).toEqual({ right: false, left: true, front: true })
  })
})

describe('wallCutout', () => {
  // Row 0: north wall; row 1: floor corridor; rows 2-5: thick south wall block (7 columns wide)
  const corridor: Tile[][] = [
    [1, 1, 1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1],
  ]

  it('returns nothing when no wall is directly south of the hero', () => {
    const open: Tile[][] = [
      [1, 1, 1, 1, 1],
      [1, 0, 0, 0, 1],
      [1, 1, 0, 1, 1],
    ]
    expect(wallCutout(open, { r: 1, c: 2 }).size).toBe(0)
  })

  it('fades walls south of the hero in a smooth gradient from center outward and leaves north/same-row walls solid', () => {
    const alphas = wallCutout(corridor, { r: 1, c: 3 })
    // North and hero-row walls are untouched
    expect(alphas.has('0_3')).toBe(false)
    expect(alphas.has('1_0')).toBe(false)
    expect(alphas.has('1_6')).toBe(false)
    // Directly covering hero is the most transparent, grading up to solid at distance >= 3
    const center = alphas.get('2_3')!
    const lateral = alphas.get('2_4')!
    const diag = alphas.get('3_4')!
    const outer = alphas.get('2_5')!
    expect(center).toBeGreaterThan(0)
    expect(center).toBeLessThan(lateral)
    expect(lateral).toBeLessThan(diag)
    expect(diag).toBeLessThan(outer)
    expect(outer).toBeLessThan(1)
    // Symmetric left and right, and beyond radius stays solid (absent)
    expect(alphas.get('2_2')).toBeCloseTo(lateral)
    expect(alphas.get('2_1')).toBeCloseTo(outer)
    expect(alphas.has('2_0')).toBe(false)
    expect(alphas.has('2_6')).toBe(false)
    expect(alphas.has('5_3')).toBe(false)
  })

  it('skips floor cells inside the cutout radius', () => {
    const withGap: Tile[][] = [
      [0, 0, 0, 0, 0],
      [1, 0, 1, 1, 1],
      [1, 0, 0, 1, 1],
    ]
    const alphas = wallCutout(withGap, { r: 0, c: 2 })
    expect(alphas.has('1_2')).toBe(true)
    expect(alphas.has('1_3')).toBe(true)
    expect(alphas.has('1_1')).toBe(false)
    expect(alphas.has('2_2')).toBe(false)
  })
})
