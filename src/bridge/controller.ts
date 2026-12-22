import { discardItem, useItem } from '../core/rules/inventory'
import { confirm, move } from '../core/rules/movement'
import { buyItem, buySkill, npcAction } from '../core/rules/npcs'
import { useSkill } from '../core/rules/skills'
import type { Dir, GameEvent, GameState, NpcAction, Rng } from '../core/types'
import type { Bus } from './bus'
import { InputQueue } from './input-queue'

export type Action =
  | { kind: 'move'; dir: Dir }
  | { kind: 'confirm' }
  | { kind: 'skill'; id: string }
  | { kind: 'useItem' | 'discardItem'; index: number }
  | { kind: 'npc'; npcId: string; action: NpcAction }
  | { kind: 'buyItem' | 'buySkill'; npcId: string; id: string }

export interface Controller {
  dispatch(a: Action): void
  setAnimating(b: boolean): void
  /** Drops the queued move/confirm, if any (e.g. a panel just opened over the board). */
  clearPending(): void
  getState(): GameState
}

export function createController(state: GameState, bus: Bus, rng: Rng): Controller {
  const execute = (a: Action): GameEvent[] => {
    switch (a.kind) {
      case 'move': return move(state, a.dir, rng)
      case 'confirm': return confirm(state, rng)
      case 'skill': return useSkill(state, a.id, rng)
      case 'useItem': return useItem(state, a.index)
      case 'discardItem': return discardItem(state, a.index)
      case 'npc': return npcAction(state, a.npcId, a.action, rng)
      case 'buyItem': return buyItem(state, a.npcId, a.id)
      case 'buySkill': return buySkill(state, a.npcId, a.id)
    }
  }

  const run = (a: Action): void => {
    const events = execute(a)
    if (events.some((e) => e.type === 'gameOver' || e.type === 'victory')) queue.clear()
    for (const e of events) bus.emit(e)
    bus.emit({ type: 'stateChanged' })
  }

  const queue = new InputQueue<Action>(run)

  return {
    dispatch(a) {
      if (a.kind === 'move' || a.kind === 'confirm') {
        if (state.phase === 'playing') queue.push(a)
      }
      else run(a)
    },
    setAnimating: (b) => queue.setBusy(b),
    clearPending: () => queue.clear(),
    getState: () => state,
  }
}
