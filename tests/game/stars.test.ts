import { describe, expect, it } from 'vitest'
import { wrap } from '../../src/game/render/stars'

describe('wrap', () => {
  it.each([[11, -9], [-11, 9], [10, -10], [-10, -10], [3, 3], [47, 7]])('brings %d back to %d', (v, out) => {
    expect(wrap(v, 0, 20)).toBe(out)
  })
  it('works around any centre', () => expect(wrap(89, 100, 20)).toBe(109))
})
