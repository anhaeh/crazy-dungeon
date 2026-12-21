import { describe, expect, it } from 'vitest'
import { createRng } from '../../src/core/rng'
import { enterDungeon, newGame, passiveHint, revealAround } from '../../src/core/state'
import { key } from '../../src/core/types'

describe('newGame', () => {
  it('builds a paladin in dungeon 1', () => {
    const s = newGame('paladin', createRng(1))
    expect(s.player.baseHealth).toBe(75)
    expect(s.player.nextLevelExp).toBe(5)
    expect(s.player.area).toBe(1)
    expect(s.player.inventory).toEqual([])
    expect(s.player.skills).toEqual([{ id: 'fury_attack', charges: 3 }, { id: 'heal', charges: 2 }])
    expect(s.dungeon.number).toBe(1)
    expect(s.player.pos).toEqual(s.dungeon.playerStart)
    expect(s.discovered.size).toBeLessThanOrEqual(21)
    expect(s.discovered.has(key(s.player.pos))).toBe(true)
    expect(s.fogEnabled).toBe(true)
    expect(s.selection).toBeNull()
  })
})

describe('enterDungeon', () => {
  it('generates the boss with the previous area, then increments area', () => {
    const s = newGame('paladin', createRng(1))
    const ev = enterDungeon(s, 6, 123)
    expect(s.player.area).toBe(2)
    expect(s.dungeon.bossId).toBe('boss_1')
    expect(ev.map((e) => e.type)).toContain('dungeonEntered')
    expect(ev).toContainEqual({ type: 'toast', text: 'Begin dungeon 6' })
  })
  it('snapshots the player before the area increment', () => {
    const s = newGame('paladin', createRng(1))
    enterDungeon(s, 6, 123)
    const snap = s.entrySnapshot as { player: { area: number }; number: number; seed: number }
    expect(snap.player.area).toBe(1)
    expect(snap.number).toBe(6)
    expect(snap.seed).toBe(123)
  })
  it('resets fog and selection', () => {
    const s = newGame('paladin', createRng(1))
    s.fogEnabled = false
    s.selection = { kind: 'monster', id: 'x' }
    enterDungeon(s, 2, 5)
    expect(s.fogEnabled).toBe(true)
    expect(s.selection).toBeNull()
    expect(s.discovered.size).toBeLessThanOrEqual(21)
  })
})

describe('revealAround', () => {
  it('reveals 5x5 minus corners', () => {
    const s = newGame('paladin', createRng(1))
    s.discovered.clear()
    revealAround(s)
    const { r, c } = s.player.pos
    expect(s.discovered.has(key({ r: r - 2, c: c - 2 }))).toBe(false)
    expect(s.discovered.has(key({ r: r - 2, c: c - 1 }))).toBe(true)
    expect(s.discovered.has(key({ r: r + 1, c: c + 2 }))).toBe(true)
    expect(s.discovered.size).toBe(21)
  })
})

describe('passiveHint', () => {
  it('shows E over a fogged portal for the paladin', () => {
    const s = newGame('paladin', createRng(1))
    s.discovered.delete(key(s.dungeon.portal))
    expect(passiveHint(s, s.dungeon.portal)).toBe('E')
  })
  it('is empty when discovered or fog disabled or nothing there', () => {
    const s = newGame('paladin', createRng(1))
    s.discovered.add(key(s.dungeon.portal))
    expect(passiveHint(s, s.dungeon.portal)).toBe('')
    s.discovered.delete(key(s.dungeon.portal))
    s.fogEnabled = false
    expect(passiveHint(s, s.dungeon.portal)).toBe('')
    s.fogEnabled = true
    expect(passiveHint(s, { r: -5, c: -5 })).toBe('')
  })
  it('wizard hints N on npcs; priest hints M only on live monsters', () => {
    const w = newGame('wizard', createRng(3))
    const npc = w.dungeon.npcs[0]
    if (npc) { w.discovered.delete(key(npc.pos)); expect(passiveHint(w, npc.pos)).toBe('N') }
    const p = newGame('priest', createRng(3))
    const m = p.dungeon.monsters[0]
    p.discovered.delete(key(m.pos))
    expect(passiveHint(p, m.pos)).toBe('M')
    m.alive = false
    expect(passiveHint(p, m.pos)).toBe('')
  })
})
