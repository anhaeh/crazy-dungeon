import { createRng } from '../../src/core/rng'
import { newGame } from '../../src/core/state'
import type { GameState, Rng } from '../../src/core/types'

/** Rng whose next() returns scripted values in order (last value repeats). */
export function fakeRng(...values: number[]): Rng {
  let i = 0
  const next = () => values[Math.min(i++, values.length - 1)]
  return { next, int: (a) => a, pick: (a) => a[0], seed: () => 1 }
}

/** Paladin with attack 10, crit 0 facing a freshly selected level-1 monster of `kind`. */
export function setup(kind = 'goblin', bossId: string | null = null): GameState {
  const s = newGame('paladin', createRng(1))
  s.player.baseAttack = 10
  s.player.baseCritical = 0.1
  s.dungeon.bossId = bossId
  s.dungeon.items = {}
  s.dungeon.props = {}
  s.dungeon.monsters = [{ id: 'm1', pos: { r: 3, c: 3 }, kind, level: 1, damage: 0, alive: true }]
  s.selection = { kind: 'monster', id: 'm1' }
  return s
}
