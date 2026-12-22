import { describe, expect, it } from 'vitest'
import { createRng } from '../../src/core/rng'
import { confirm, move } from '../../src/core/rules/movement'
import { INVENTORY_MAX } from '../../src/core/rules/inventory'
import { key } from '../../src/core/types'
import type { GameState, Tile } from '../../src/core/types'
import { fakeRng, setup } from './helpers'

/** 7x7 map: wall border, floor inside; player at (3,3); no monsters/npcs/items. */
function room(): GameState {
  const s = setup()
  const tiles: Tile[][] = Array.from({ length: 7 }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => (r === 0 || c === 0 || r === 6 || c === 6 ? 1 : 0)))
  s.dungeon.tiles = tiles
  s.dungeon.monsters = []
  s.dungeon.npcs = []
  s.dungeon.items = {}
  s.dungeon.portal = { r: 5, c: 5 }
  s.player.pos = { r: 3, c: 3 }
  s.discovered = new Set()
  s.selection = null
  return s
}
const withMonster = (s: GameState, r: number, c: number) => {
  s.dungeon.monsters = [{ id: 'm1', pos: { r, c }, kind: 'goblin', level: 1, damage: 0, alive: true }]
}
const types = (ev: { type: string }[]) => ev.map((e) => e.type)

describe('move', () => {
  it('moves onto free floor and discovers the tile', () => {
    const s = room()
    const ev = move(s, 'up', fakeRng(0.9))
    expect(s.player.pos).toEqual({ r: 2, c: 3 })
    expect(s.discovered.has(key({ r: 2, c: 3 }))).toBe(true)
    expect(types(ev)).toEqual(['moved', 'fogChanged'])
  })

  it('bumps against a wall and stays', () => {
    const s = room()
    s.player.pos = { r: 1, c: 1 }
    const ev = move(s, 'left', fakeRng(0.9))
    expect(s.player.pos).toEqual({ r: 1, c: 1 })
    expect(ev).toEqual([{ type: 'bumped', dir: 'left' }])
  })

  it('selects a prop, and bumps against it once searched', () => {
    const s = room()
    s.dungeon.props = { '3_4': 'boulder' }
    expect(move(s, 'right', fakeRng(0.9))).toEqual([{ type: 'selected', selection: { kind: 'prop', id: '3_4' } }])
    expect(types(move(s, 'right', fakeRng(0)))).toContain('propSearched')
    expect(s.selection).toBeNull()
    expect(move(s, 'right', fakeRng(0.9))).toEqual([{ type: 'bumped', dir: 'right' }])
    expect(s.player.pos).toEqual({ r: 3, c: 3 })
  })

  it('bumps out of the map', () => {
    const s = room()
    s.player.pos = { r: 0, c: 0 }
    expect(move(s, 'up', fakeRng(0.9))).toEqual([{ type: 'bumped', dir: 'up' }])
  })

  it('bump clears a previous selection', () => {
    const s = room()
    withMonster(s, 3, 4)
    s.selection = { kind: 'monster', id: 'm1' }
    s.player.pos = { r: 1, c: 1 }
    const ev = move(s, 'up', fakeRng(0.9))
    expect(s.selection).toBeNull()
    expect(ev).toEqual([{ type: 'selected', selection: null }, { type: 'bumped', dir: 'up' }])
  })

  it('first move towards a monster selects it without damage', () => {
    const s = room()
    withMonster(s, 2, 3)
    const ev = move(s, 'up', fakeRng(0.9))
    expect(ev).toEqual([{ type: 'selected', selection: { kind: 'monster', id: 'm1' } }])
    expect(s.dungeon.monsters[0].damage).toBe(0)
    expect(s.player.pos).toEqual({ r: 3, c: 3 })
  })

  it('selecting an NPC blocks and selects it', () => {
    const s = room()
    s.dungeon.npcs = [{ id: 'n1', pos: { r: 3, c: 4 }, type: 'merchant' }]
    const ev = move(s, 'right', fakeRng(0.9))
    expect(s.selection).toEqual({ kind: 'npc', id: 'n1' })
    expect(ev).toEqual([{ type: 'selected', selection: { kind: 'npc', id: 'n1' } }])
  })

  it('dead monsters do not block', () => {
    const s = room()
    withMonster(s, 2, 3)
    s.dungeon.monsters[0].alive = false
    move(s, 'up', fakeRng(0.9))
    expect(s.player.pos).toEqual({ r: 2, c: 3 })
    expect(s.selection).toBeNull()
  })

  it('moving elsewhere with a selection clears it first and moves', () => {
    const s = room()
    withMonster(s, 2, 3)
    s.selection = { kind: 'monster', id: 'm1' }
    const ev = move(s, 'left', fakeRng(0.9))
    expect(s.selection).toBeNull()
    expect(s.player.pos).toEqual({ r: 3, c: 2 })
    expect(types(ev)).toEqual(['selected', 'moved', 'fogChanged'])
    expect(ev[0]).toEqual({ type: 'selected', selection: null })
  })

  it('selecting another entity replaces the selection', () => {
    const s = room()
    withMonster(s, 2, 3)
    s.dungeon.npcs = [{ id: 'n1', pos: { r: 3, c: 4 }, type: 'merchant' }]
    s.selection = { kind: 'monster', id: 'm1' }
    const ev = move(s, 'right', fakeRng(0.9))
    expect(ev).toEqual([
      { type: 'selected', selection: null },
      { type: 'selected', selection: { kind: 'npc', id: 'n1' } },
    ])
    expect(s.selection).toEqual({ kind: 'npc', id: 'n1' })
  })

  it('same direction again confirms: damage exactly once', () => {
    const s = room()
    s.player.baseAttack = 1
    withMonster(s, 2, 3)
    move(s, 'up', fakeRng(0.9))
    const ev = move(s, 'up', fakeRng(0.9))
    expect(ev.filter((e) => e.type === 'damageDealt')).toHaveLength(1)
    expect(s.dungeon.monsters[0].damage).toBeGreaterThan(0)
    expect(s.player.pos).toEqual({ r: 3, c: 3 })
  })

  it('stale selection (dead monster) is cleared and normal rules apply', () => {
    const s = room()
    withMonster(s, 2, 3)
    s.dungeon.monsters[0].alive = false
    s.selection = { kind: 'monster', id: 'm1' }
    const ev = move(s, 'up', fakeRng(0.9))
    expect(types(ev)).toEqual(['selected', 'moved', 'fogChanged'])
    expect(s.player.pos).toEqual({ r: 2, c: 3 })
  })

  it('picks up an item', () => {
    const s = room()
    s.dungeon.items[key({ r: 2, c: 3 })] = 'potion'
    const before = s.player.inventory.length
    const ev = move(s, 'up', fakeRng(0.9))
    expect(s.player.inventory).toHaveLength(before + 1)
    expect(s.dungeon.items[key({ r: 2, c: 3 })]).toBeUndefined()
    expect(types(ev)).toEqual(['moved', 'fogChanged', 'itemPicked', 'toast'])
    expect(ev.at(-1)).toMatchObject({ type: 'toast', log: 'pickup' })
    expect((ev[3] as { text: string }).text).toMatch(/^Player picked .+/)
  })

  it('leaves the item when inventory is 10/10', () => {
    const s = room()
    s.player.inventory = Array(INVENTORY_MAX).fill('potion')
    s.dungeon.items[key({ r: 2, c: 3 })] = 'potion'
    const ev = move(s, 'up', fakeRng(0.9))
    expect(s.dungeon.items[key({ r: 2, c: 3 })]).toBe('potion')
    expect(s.player.inventory).toHaveLength(INVENTORY_MAX)
    expect(ev).toContainEqual({ type: 'toast', text: 'Inventory is full' })
    expect(types(ev)).not.toContain('itemPicked')
  })

  it('stepping on the portal enters the next dungeon', () => {
    const s = room()
    const n = s.dungeon.number
    s.dungeon.portal = { r: 2, c: 3 }
    const ev = move(s, 'up', createRng(5))
    expect(s.dungeon.number).toBe(n + 1)
    expect(types(ev).slice(0, 2)).toEqual(['moved', 'fogChanged'])
    expect(types(ev)).toContain('dungeonEntered')
  })

  it('returns [] when not playing', () => {
    const s = room()
    s.phase = 'dead'
    expect(move(s, 'up', fakeRng(0.9))).toEqual([])
    expect(confirm(s, fakeRng(0.9))).toEqual([])
  })
})

describe('confirm', () => {
  it('without selection returns []', () => {
    expect(confirm(room(), fakeRng(0.9))).toEqual([])
  })

  it('attacks the selected adjacent monster', () => {
    const s = room()
    withMonster(s, 2, 3)
    s.selection = { kind: 'monster', id: 'm1' }
    const ev = confirm(s, fakeRng(0.9))
    expect(types(ev)).toContain('damageDealt')
  })

  it('talks to the selected adjacent npc', () => {
    const s = room()
    s.dungeon.npcs = [{ id: 'n1', pos: { r: 3, c: 4 }, type: 'merchant', items: [], skills: [] }]
    s.selection = { kind: 'npc', id: 'n1' }
    expect(types(confirm(s, fakeRng(0.9)))).toContain('shopOpened')
  })

  it('non-adjacent selection is cleared', () => {
    const s = room()
    withMonster(s, 1, 1)
    s.selection = { kind: 'monster', id: 'm1' }
    const ev = confirm(s, fakeRng(0.9))
    expect(s.selection).toBeNull()
    expect(ev).toEqual([{ type: 'selected', selection: null }])
  })
})
