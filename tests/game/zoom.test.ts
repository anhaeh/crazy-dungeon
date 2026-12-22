import { afterEach, describe, expect, it, vi } from 'vitest'
import { cameraOffset } from '../../src/game/render3d/geometry'
import { computeZoom, TILE } from '../../src/game/zoom'

describe('computeZoom', () => {
  it('scales the 160px-wide world view by whole steps', () => {
    expect(computeZoom(320)).toBe(2)
    expect(computeZoom(390)).toBe(2)
    expect(computeZoom(768)).toBe(4)
  })
  it('never goes below 1', () => {
    expect(computeZoom(100)).toBe(1)
  })
  it('uses 20px source tiles', () => {
    expect(TILE).toBe(20)
  })
})

describe('desktop view', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is 25% further away than on touch devices, in 3D and 2D', () => {
    const touch = cameraOffset(1920, 1080)
    expect(computeZoom(1600)).toBe(10)
    vi.stubGlobal('window', { matchMedia: (q: string) => ({ matches: q === '(pointer: fine)' }) })
    const desktop = cameraOffset(1920, 1080)
    expect(desktop.y / touch.y).toBeCloseTo(1.25)
    expect(desktop.z / touch.z).toBeCloseTo(1.25)
    expect(computeZoom(1600)).toBe(8)
  })
})
