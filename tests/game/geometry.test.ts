import { describe, expect, it } from 'vitest'
import { cameraOffset, FOV, inLineWithFloor, PITCH, roofKey, TILES_ACROSS, WALL_H } from '../../src/game/render3d/geometry'

describe('3D view geometry', () => {
  it.each([[412, 860], [412, 780], [768, 1024]])('shows 8 tiles across at %ix%i, from a 50° pitch', (w, h) => {
    const { y, z } = cameraOffset(w, h)
    expect(TILES_ACROSS).toBe(8)
    expect(2 * Math.hypot(y, z) * Math.tan((FOV * Math.PI) / 360) * (w / h)).toBeCloseTo(8)
    expect(Math.atan2(y, z)).toBeCloseTo(PITCH)
    expect(PITCH).toBeCloseTo((50 * Math.PI) / 180)
  })
  it('keeps walls too low to hide the feet of someone in the cell behind', () => {
    expect(WALL_H).toBeLessThanOrEqual(0.5 * Math.tan(PITCH))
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
})
