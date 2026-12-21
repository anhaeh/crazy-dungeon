import { items } from '../data'
import type { PlayerState } from './types'

export interface DerivedStats {
  attack: number; maxHealth: number; critical: number; goldMultiplier: number; currentHealth: number
}

export function stats(p: PlayerState): DerivedStats {
  let attack = p.baseAttack
  let maxHealth = p.baseHealth
  let critical = p.baseCritical
  let gold = 0
  for (const id of p.inventory) {
    const def = items[id]
    if (!def) throw new Error(`Unknown item id: ${id}`)
    const n = (def as { counter?: number }).counter ?? 0
    switch (def.type) {
      case 'attack': attack += n; break
      case 'life': maxHealth += n; break
      case 'critical': critical += n; break
      case 'gold': gold += n; break
    }
  }
  return { attack, maxHealth, critical, goldMultiplier: 1 + gold, currentHealth: maxHealth - p.damage }
}
