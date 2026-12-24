import { items, terrains } from '../../data'
import { isVillage } from '../dungeon/village'
import { enterAdventureFloor, enterDungeon, enterVillage, revealAround } from '../state'
import { key } from '../types'
import type { Dir, GameEvent, GameState, LogKind, Pos, Rng } from '../types'
import { campaignAdvance, campaignCleared } from './campaign'
import { attack } from './combat'
import { inventoryFull } from './inventory'
import { talk } from './npcs'
import { searchable, searchProp } from './props'

const DELTAS: Record<Dir, Pos> = {
  up: { r: -1, c: 0 }, down: { r: 1, c: 0 }, left: { r: 0, c: -1 }, right: { r: 0, c: 1 },
}
const toast = (text: string, log?: LogKind): GameEvent => (log ? { type: 'toast', text, log } : { type: 'toast', text })
const clearedEvent: GameEvent = { type: 'selected', selection: null }
const same = (a: Pos, b: Pos) => a.r === b.r && a.c === b.c

/** Position of the selected entity, or null if it no longer exists / is dead. */
export function selectedPos(s: GameState): Pos | null {
  const sel = s.selection
  if (!sel) return null
  if (sel.kind === 'monster') {
    const m = s.dungeon.monsters.find((x) => x.id === sel.id)
    return m && m.alive ? m.pos : null
  }
  if (sel.kind === 'prop') {
    const [r, c] = sel.id.split('_').map(Number)
    return searchable(s, sel.id) ? { r, c } : null
  }
  return s.dungeon.npcs.find((x) => x.id === sel.id)?.pos ?? null
}

export function confirm(s: GameState, rng: Rng): GameEvent[] {
  if (s.phase !== 'playing' || !s.selection) return []
  const pos = selectedPos(s)
  const p = s.player.pos
  if (!pos || Math.abs(pos.r - p.r) + Math.abs(pos.c - p.c) !== 1) {
    s.selection = null
    return [clearedEvent]
  }
  if (s.selection.kind === 'monster') return attack(s, rng, { multiplier: 1, ranged: false })
  if (s.selection.kind === 'prop') return searchProp(s, s.selection.id, rng)
  return talk(s, s.selection.id, rng)
}

export function move(s: GameState, dir: Dir, rng: Rng): GameEvent[] {
  if (s.phase !== 'playing') return []
  const from = s.player.pos
  const d = DELTAS[dir]
  const to: Pos = { r: from.r + d.r, c: from.c + d.c }

  const selPos = selectedPos(s)
  if (selPos && same(selPos, to)) return confirm(s, rng)

  const events: GameEvent[] = []
  if (s.selection) {
    s.selection = null
    events.push(clearedEvent)
  }
  const select = (kind: 'monster' | 'npc' | 'prop', id: string) => {
    s.selection = { kind, id }
    events.push({ type: 'selected', selection: s.selection })
    return events
  }

  if (searchable(s, key(to))) return select('prop', key(to))
  const tile = s.dungeon.tiles[to.r]?.[to.c]
  if (tile === undefined || !terrains[String(tile)].available || s.dungeon.props[key(to)]) {
    events.push({ type: 'bumped', dir })
    return events
  }
  const monster = s.dungeon.monsters.find((m) => m.alive && same(m.pos, to))
  if (monster) return select('monster', monster.id)
  const npc = s.dungeon.npcs.find((n) => same(n.pos, to))
  if (npc) return select('npc', npc.id)

  s.player.pos = { ...to }
  events.push({ type: 'moved', from: { ...from }, to: { ...to } })
  revealAround(s)
  events.push({ type: 'fogChanged' })

  const k = key(to)
  const itemId = s.dungeon.items[k]
  if (itemId) {
    if (inventoryFull(s)) events.push(toast('Inventory is full'))
    else {
      delete s.dungeon.items[k]
      s.player.inventory.push(itemId)
      events.push({ type: 'itemPicked', itemId, pos: { ...to } }, toast(`Player picked ${items[itemId].name}`, 'pickup'))
    }
  }
  if (same(to, s.dungeon.portal)) {
    if (isVillage(s.dungeon)) {
      events.push(...campaignAdvance(s), ...enterAdventureFloor(s, 1, 'fromAbove', rng))
    } else if (campaignCleared(s)) {
      events.push(...enterVillage(s, rng.seed(), true))
    } else if (s.adventure) {
      events.push(...enterAdventureFloor(s, s.dungeon.number + 1, 'fromAbove', rng))
    } else {
      events.push(...enterDungeon(s, s.dungeon.number + 1, rng.seed()))
    }
  } else if (s.adventure && s.dungeon.backPortal && same(to, s.dungeon.backPortal)) {
    if (s.dungeon.number === 1 || campaignCleared(s)) events.push(...enterVillage(s, rng.seed(), true))
    else events.push(...enterAdventureFloor(s, s.dungeon.number - 1, 'fromBelow', rng))
  }
  return events
}
