import { describe, expect, it } from 'vitest'
import { cellColor, MINIMAP_COLORS } from '../../src/ui/panels/minimap'
import { setup } from '../core/helpers'

describe('cellColor: props', () => {
  const state = () => {
    const s = setup()
    s.fogEnabled = false
    s.player.pos = { r: 0, c: 0 }
    s.dungeon.tiles = [[0, 0]]
    s.dungeon.props = { '0_1': 'barrel' }
    return s
  }

  it('marks a prop that can still be searched', () => {
    const s = state()
    expect(cellColor(s, 0, 1)).toBe(MINIMAP_COLORS.prop)
    s.searched.set('0_1', 'potion') // left inside for lack of room
    expect(cellColor(s, 0, 1)).toBe(MINIMAP_COLORS.prop)
  })

  it('drops the mark once the prop has been emptied', () => {
    const s = state()
    s.searched.set('0_1', null)
    expect(cellColor(s, 0, 1)).toBe(MINIMAP_COLORS.floor)
  })
})
