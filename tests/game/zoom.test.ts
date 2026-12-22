import { describe, expect, it } from 'vitest'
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
