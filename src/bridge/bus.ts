import type { GameEvent } from '../core/types'

type Type = GameEvent['type']
type Listener<T extends Type> = (e: Extract<GameEvent, { type: T }>) => void

export interface Bus {
  on<T extends Type>(type: T, fn: Listener<T>): () => void
  emit(e: GameEvent): void
}

export function createBus(): Bus {
  type Any = (e: GameEvent) => void
  const listeners = new Map<Type, Any[]>()
  return {
    on(type, fn) {
      const list = listeners.get(type) ?? []
      const f = fn as unknown as Any
      list.push(f)
      listeners.set(type, list)
      return () => {
        const cur = listeners.get(type) ?? []
        listeners.set(type, cur.filter((x) => x !== f))
      }
    },
    emit(e) {
      // snapshot so (un)subscribing during dispatch doesn't affect this emit
      for (const fn of [...(listeners.get(e.type) ?? [])]) fn(e)
    },
  }
}
