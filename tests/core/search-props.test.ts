import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { INVENTORY_MAX } from '../../src/core/rules/inventory'
import { confirm } from '../../src/core/rules/movement'
import { searchable, searchProp } from '../../src/core/rules/props'
import { enterDungeon } from '../../src/core/state'
import type { GameState } from '../../src/core/types'
import { props } from '../../src/data'
import { fakeRng, setup } from './helpers'

const CELL = '3_4'
function facingProp(): GameState {
  const s = setup()
  s.dungeon.theme = 'cave'
  s.dungeon.monsters = []
  s.dungeon.props = { [CELL]: 'boulder' }
  s.player.pos = { r: 3, c: 3 }
  s.selection = { kind: 'prop', id: CELL }
  return s
}
const found = (s: GameState, ...rolls: number[]) => searchProp(s, CELL, fakeRng(...rolls)).find((e) => e.type === 'propSearched')

describe('searching a prop', () => {
  it('gives an item as often as a monster drops one', () => {
    const s = facingProp()
    expect(found(s, 0.86)).toEqual({ type: 'propSearched', pos: { r: 3, c: 4 }, itemId: 'potion' })
    expect(s.player.inventory).toEqual(['potion'])
    const strong = facingProp()
    strong.player.level = 5
    expect(found(strong, 0.86, 0.99)).not.toHaveProperty('itemId')
  })

  it('gives some gold, or nothing', () => {
    const s = facingProp()
    expect(found(s, 0.5, 0.1)).toEqual({ type: 'propSearched', pos: { r: 3, c: 4 }, gold: 5 })
    expect(s.player.gold).toBe(5)
    expect(found(facingProp(), 0.5, 0.9)).toEqual({ type: 'propSearched', pos: { r: 3, c: 4 } })
  })

  it('works only once per dungeon and clears the selection', () => {
    const s = facingProp()
    searchProp(s, CELL, fakeRng(0.5, 0.9))
    expect(s.selection).toBeNull()
    expect(searchable(s, CELL)).toBe(false)
    expect(searchProp(s, CELL, fakeRng(0.99))).toEqual([])
    enterDungeon(s, 2, 1)
    expect(s.searched.size).toBe(0)
  })

  it('keeps the item inside while the inventory is full', () => {
    const s = facingProp()
    s.player.inventory = Array(INVENTORY_MAX).fill('dagger')
    expect(found(s, 0.99)).toBeUndefined()
    expect(searchable(s, CELL)).toBe(true)
    expect(s.selection).not.toBeNull()
    s.player.inventory.pop()
    expect(found(s, 0)).toMatchObject({ itemId: 'potion' }) // the same item, whatever the roll
  })

  it('needs the prop next to the player', () => {
    const s = facingProp()
    s.player.pos = { r: 1, c: 1 }
    expect(confirm(s, fakeRng(0.99))).toEqual([{ type: 'selected', selection: null }])
    expect(searchable(s, CELL)).toBe(true)
  })

  it('has a portrait for every prop', () => {
    for (const [theme, kinds] of Object.entries(props)) for (const { id } of kinds)
      expect(existsSync(`public/assets/terrains/${theme}/portraits/${id}.png`), `${theme}/${id}`).toBe(true)
  })
})
