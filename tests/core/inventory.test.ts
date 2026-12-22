import { describe, expect, it } from 'vitest'
import { items } from '../../src/data'
import { INVENTORY_MAX, discardItem, useItem } from '../../src/core/rules/inventory'
import { setup } from './helpers'

const toasts = (e: { type: string }[]) => e.filter((x) => x.type === 'toast').map((x) => (x as unknown as { text: string }).text)

describe('useItem', () => {
  it('potion heals counter without going below 0 and is consumed', () => {
    const s = setup()
    s.player.inventory = ['potion']
    s.player.damage = 50
    const ev = useItem(s, 0)
    expect(s.player.damage).toBe(20)
    expect(s.player.inventory).toEqual([])
    expect(ev.some((e) => e.type === 'healed')).toBe(true)
  })
  it('potion with full health is not consumed', () => {
    const s = setup()
    s.player.inventory = ['potion']
    const ev = useItem(s, 0)
    expect(toasts(ev)).toContain('Player has full health')
    expect(s.player.inventory).toEqual(['potion'])
  })
  it('non-potion or invalid index does nothing', () => {
    const s = setup()
    s.player.inventory = ['dagger']
    expect(useItem(s, 0)).toEqual([])
    expect(useItem(s, 5)).toEqual([])
    expect(useItem(s, -1)).toEqual([])
    expect(s.player.inventory).toEqual(['dagger'])
  })
})

describe('discardItem', () => {
  it('reports which item was discarded', () => {
    const s = setup()
    s.player.inventory = ['dagger']
    expect(discardItem(s, 0)).toEqual([{ type: 'itemDiscarded', itemId: 'dagger' }])
  })
  it('discarding a life item reduces damage, min 0', () => {
    const s = setup()
    s.player.inventory = ['potion']
    const life = Object.entries(items).find(([, d]) => d.type === 'life')!
    s.player.inventory = [life[0]]
    s.player.damage = 1
    discardItem(s, 0)
    expect(s.player.damage).toBe(0)
    expect(s.player.inventory).toEqual([])
  })
  it('discarding a normal item just removes it; invalid index is a no-op', () => {
    const s = setup()
    s.player.inventory = ['dagger']
    s.player.damage = 7
    expect(discardItem(s, 3)).toEqual([])
    discardItem(s, 0)
    expect(s.player.inventory).toEqual([])
    expect(s.player.damage).toBe(7)
  })
  it('INVENTORY_MAX is 10', () => expect(INVENTORY_MAX).toBe(10))
})
