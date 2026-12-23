import { isVillage } from '../core/dungeon/village'
import type { GameState, LogKind } from '../core/types'
import { items, monsters } from '../data'
import type { Bus } from './bus'

export interface LogEntry { kind: LogKind; text: string }
export interface QuestLog {
  /** What happened in the current dungeon, newest first. */
  entries(): readonly LogEntry[]
}

/** Records the bus events of the current dungeon; entering another one starts the log over. */
export function createQuestLog(state: GameState, bus: Bus): QuestLog {
  let log: LogEntry[] = []
  const add = (kind: LogKind, text: string) => { log.unshift({ kind, text }) }
  const begin = () => {
    log = []
    add('dungeon', isVillage(state.dungeon) ? 'Entered the village' : `Begin dungeon ${state.dungeon.number}`)
  }
  // Dead monsters stay in the list, so the killing blow still finds its name.
  const monsterName = (id: string | undefined) => {
    const m = state.dungeon.monsters.find((x) => x.id === id)
    return m && monsters[m.kind].name
  }

  begin() // the first dungeon was entered before the bus existed
  bus.on('dungeonEntered', begin)
  bus.on('damageDealt', (e) => {
    const name = monsterName(e.monsterId) ?? 'monster'
    if (e.critical) add('critical', `Critical hit on ${name}: ${e.amount}`)
    else add('attack', `You hit ${name}: ${e.amount}`)
  })
  bus.on('playerDamaged', (e) => {
    const name = monsterName(e.monsterId)
    add('monsterAttack', name ? `${name} hits you: ${e.amount}` : `You take ${e.amount} damage`)
  })
  bus.on('itemDropped', (e) => add('drop', `${monsterName(e.monsterId) ?? 'Monster'} dropped a ${items[e.itemId].name}`))
  bus.on('itemDiscarded', (e) => add('discard', `You discarded ${items[e.itemId].name}`))
  bus.on('gameOver', () => add('heroDeath', 'You died'))
  bus.on('victory', () => add('victory', 'Victory!'))
  bus.on('toast', (e) => { if (e.log) add(e.log, e.text) })

  return { entries: () => log }
}
