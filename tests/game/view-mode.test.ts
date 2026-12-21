import { describe, expect, it } from 'vitest'
import { viewMode } from '../../src/game/view-mode'

describe('viewMode', () => {
  it('is 3D when WebGL is available', () => expect(viewMode('', true)).toBe('3d'))
  it('is 2D when asked for with ?2d', () => expect(viewMode('?2d', true)).toBe('2d'))
  it('falls back to 2D without WebGL', () => expect(viewMode('', false)).toBe('2d'))
})
