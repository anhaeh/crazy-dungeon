import { describe, expect, it } from 'vitest'
import { createBus } from '../../src/bridge/bus'
import { createController } from '../../src/bridge/controller'
import type { GameEvent } from '../../src/core/types'
import { fakeRng, setup } from '../core/helpers'

function build() {
  const s = setup()
  s.player.pos = { r: 3, c: 2 } // monster m1 at (3,3), selected, to the right
  const bus = createBus()
  const log: GameEvent['type'][] = []
  for (const t of ['damageDealt', 'selected', 'moved', 'bumped', 'stateChanged', 'gameOver'] as const) bus.on(t, () => log.push(t))
  const c = createController(s, bus, fakeRng(0.9))
  return { s, bus, log, c }
}

describe('bus', () => {
  it('calls listeners in order, supports unsubscribe', () => {
    const bus = createBus()
    const out: string[] = []
    bus.on('toast', (e) => out.push('a' + e.text))
    const off = bus.on('toast', (e) => out.push('b' + e.text))
    bus.emit({ type: 'toast', text: '1' })
    off()
    bus.emit({ type: 'toast', text: '2' })
    expect(out).toEqual(['a1', 'b1', 'a2'])
  })
})

describe('controller', () => {
  it('emits stateChanged once after an action, even with no events', () => {
    const { c, log, s } = build()
    s.selection = null
    c.dispatch({ kind: 'confirm' })
    expect(log).toEqual(['stateChanged'])
  })

  it('while animating, a move into a selected monster waits and attacks exactly once', () => {
    const { c, log, s } = build()
    c.setAnimating(true)
    c.dispatch({ kind: 'move', dir: 'right' })
    c.dispatch({ kind: 'move', dir: 'right' })
    expect(log).toEqual([])
    expect(s.dungeon.monsters[0].damage).toBe(0)
    c.setAnimating(false)
    expect(log.filter((t) => t === 'damageDealt')).toHaveLength(1)
    c.setAnimating(false)
    expect(log.filter((t) => t === 'damageDealt')).toHaveLength(1)
  })

  it('setAnimating(true) from inside a listener queues the next move', () => {
    const { c, bus, log } = build()
    bus.on('damageDealt', () => c.setAnimating(true))
    c.dispatch({ kind: 'move', dir: 'right' })
    c.dispatch({ kind: 'move', dir: 'right' })
    expect(log.filter((t) => t === 'damageDealt')).toHaveLength(1)
    c.setAnimating(false)
    expect(log.filter((t) => t === 'damageDealt')).toHaveLength(2)
  })

  it('gameOver discards the queued action', () => {
    const { c, bus, log, s } = build()
    s.player.damage = s.player.baseHealth - 3
    bus.on('damageDealt', () => { c.setAnimating(true); c.dispatch({ kind: 'move', dir: 'right' }) })
    c.dispatch({ kind: 'move', dir: 'right' })
    expect(s.phase).toBe('dead')
    const n = log.length
    c.setAnimating(false)
    expect(log).toHaveLength(n)
    expect(log.filter((t) => t === 'gameOver')).toHaveLength(1)
  })
})
