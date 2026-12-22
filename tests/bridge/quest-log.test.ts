import { beforeEach, describe, expect, it } from 'vitest'
import { createBus, type Bus } from '../../src/bridge/bus'
import { createQuestLog, type QuestLog } from '../../src/bridge/quest-log'
import { enterDungeon } from '../../src/core/state'
import type { GameEvent, GameState } from '../../src/core/types'
import { setup } from '../core/helpers'

let s: GameState
let bus: Bus
let log: QuestLog
beforeEach(() => { s = setup(); bus = createBus(); log = createQuestLog(s, bus) })

describe('quest log', () => {
  it('starts with the current dungeon', () => {
    s.dungeon.number = 4 // a loaded save: its dungeonEntered happened before the bus existed
    expect(createQuestLog(s, bus).entries()).toEqual([{ kind: 'dungeon', text: 'Begin dungeon 4' }])
  })
  it('puts the newest entry first', () => {
    bus.emit({ type: 'damageDealt', monsterId: 'm1', amount: 14, critical: false })
    bus.emit({ type: 'playerDamaged', amount: 6, monsterId: 'm1' })
    expect(log.entries()).toEqual([
      { kind: 'monsterAttack', text: 'Goblin hits you: 6' },
      { kind: 'attack', text: 'You hit Goblin: 14' },
      { kind: 'dungeon', text: 'Begin dungeon 1' },
    ])
  })
  it('truncates on a new dungeon', () => {
    bus.emit({ type: 'itemDiscarded', itemId: 'dagger' })
    for (const e of enterDungeon(s, 2, 1)) bus.emit(e)
    expect(log.entries()).toEqual([{ kind: 'dungeon', text: 'Begin dungeon 2' }])
  })
  it('keeps the killing blow and the death', () => {
    bus.emit({ type: 'playerDamaged', amount: 6 })
    bus.emit({ type: 'gameOver' })
    expect(log.entries().slice(0, 2)).toEqual([
      { kind: 'heroDeath', text: 'You died' }, { kind: 'monsterAttack', text: 'You take 6 damage' }])
  })
  it.each<[GameEvent, string, string]>([
    [{ type: 'damageDealt', monsterId: 'm1', amount: 28, critical: true }, 'critical', 'Critical hit on Goblin: 28'],
    [{ type: 'itemDropped', itemId: 'potion', pos: { r: 3, c: 3 }, monsterId: 'm1' }, 'drop', 'Goblin dropped a Potion'],
    [{ type: 'itemDiscarded', itemId: 'dagger' }, 'discard', 'You discarded Dagger'],
    [{ type: 'victory' }, 'victory', 'Victory!'],
    [{ type: 'toast', text: 'Player bought Dagger', log: 'buy' }, 'buy', 'Player bought Dagger'],
  ])('logs %o', (e, kind, text) => {
    bus.emit(e)
    expect(log.entries()[0]).toEqual({ kind, text })
  })
  it('ignores moves, bumps, selection and untagged toasts', () => {
    bus.emit({ type: 'bumped', dir: 'up' })
    bus.emit({ type: 'selected', selection: null })
    bus.emit({ type: 'moved', from: { r: 1, c: 1 }, to: { r: 1, c: 2 } })
    bus.emit({ type: 'toast', text: 'Insufficient gold' })
    expect(log.entries()).toHaveLength(1)
  })
})
