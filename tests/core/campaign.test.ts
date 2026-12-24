import { describe, expect, it } from 'vitest'
import { generateDungeon } from '../../src/core/dungeon/generate'
import { isVillage } from '../../src/core/dungeon/village'
import { createRng } from '../../src/core/rng'
import { campaignAdvance, campaignKill, campaignOrder, CAMPAIGN_KILLS } from '../../src/core/rules/campaign'
import { attack } from '../../src/core/rules/combat'
import { move } from '../../src/core/rules/movement'
import { enterAdventureFloor, newGame } from '../../src/core/state'
import { key } from '../../src/core/types'
import type { Dir, Dungeon, GameState, Pos } from '../../src/core/types'
import { monsters as monstersData } from '../../src/data'
import { fakeRng } from './helpers'

function stepOnto(d: Dungeon, target: Pos): { from: Pos; dir: Dir } {
  for (const [dr, dc, dir] of [[1, 0, 'up'], [-1, 0, 'down'], [0, 1, 'left'], [0, -1, 'right']] as const) {
    const from = { r: target.r + dr, c: target.c + dc }
    const t = d.tiles[from.r]?.[from.c]
    if (t !== undefined && t !== 1 && !d.props[key(from)]) return { from, dir }
  }
  throw new Error(`No walkable neighbour around ${key(target)}`)
}

/** Walks onto `target` with nothing in the way. */
function walkOnto(s: GameState, target: Pos, seed: number) {
  s.dungeon.monsters = []
  s.dungeon.npcs = []
  const step = stepOnto(s.dungeon, target)
  s.player.pos = step.from
  return move(s, step.dir, createRng(seed))
}

/** Kills `n` goblins in one blow each, as if they stood on this floor. */
function slay(s: GameState, n: number) {
  s.player.baseAttack = 9999
  const events = []
  for (let i = 0; i < n; i++) {
    s.dungeon.monsters = [{ id: `k${i}`, pos: { r: 1, c: 1 }, kind: 'goblin', level: 1, damage: 0, alive: true }]
    s.selection = { kind: 'monster', id: `k${i}` }
    events.push(...attack(s, fakeRng(0.99, 0.0), { multiplier: 1, ranged: false }))
  }
  return events
}

const campaign = (s: GameState) => s.adventure!.campaign!

describe('Campaign order and kill counter', () => {
  it('chains the 6 territories in a fixed circular order starting at the chosen one', () => {
    expect(campaignOrder('village')).toEqual(['village', 'swamp', 'crypt', 'frozen_village', 'ashen_town', 'ruins'])
    expect(campaignOrder('crypt')).toEqual(['crypt', 'frozen_village', 'ashen_town', 'ruins', 'village', 'swamp'])
  })

  it('starts in the village with the chosen map and no kills', () => {
    const s = newGame('paladin', createRng(3), 'campaign', 'swamp')
    expect(s.mode).toBe('campaign')
    expect(isVillage(s.dungeon)).toBe(true)
    expect(campaign(s)).toEqual({ order: campaignOrder('swamp'), index: 0, kills: 0, cleared: false })
  })

  it('clears the map at 100 kills, then stops counting', () => {
    const s = newGame('paladin', createRng(3), 'campaign', 'swamp')
    expect(slay(s, CAMPAIGN_KILLS - 1).some((e) => e.type === 'toast' && /cleared/.test(e.text))).toBe(false)
    expect(campaign(s).kills).toBe(99)
    const last = campaignKill(s)
    expect(campaign(s)).toMatchObject({ kills: 100, cleared: true })
    expect(last).toContainEqual(expect.objectContaining({ type: 'toast', text: expect.stringMatching(/Swamp cleared/) }))
    expect(campaignKill(s)).toEqual([])
    expect(campaign(s).kills).toBe(100)
  })

  it('wins the run when the sixth territory is cleared', () => {
    const s = newGame('paladin', createRng(3), 'campaign', 'village')
    campaign(s).index = 5
    campaign(s).kills = CAMPAIGN_KILLS - 1
    const events = campaignKill(s)
    expect(events).toContainEqual({ type: 'victory' })
    expect(s.phase).toBe('won')
  })

  it('advancing moves to the next map with a fresh counter and forgets the old floors', () => {
    const s = newGame('paladin', createRng(3), 'campaign', 'ashen_town')
    expect(campaignAdvance(s)).toEqual([])
    enterAdventureFloor(s, 1, 'fromAbove', createRng(4))
    campaign(s).kills = CAMPAIGN_KILLS
    campaign(s).cleared = true
    const events = campaignAdvance(s)
    expect(campaign(s)).toMatchObject({ index: 1, kills: 0, cleared: false })
    expect(s.adventure!.floors).toEqual({})
    expect(events).toContainEqual(expect.objectContaining({ type: 'toast', text: expect.stringMatching(/Ruins/) }))
  })
})

describe('Campaign floors', () => {
  it('builds every floor, boss room included, in the map theme with native monsters', () => {
    const s = newGame('paladin', createRng(8), 'campaign', 'swamp')
    for (let n = 1; n <= 6; n++) {
      enterAdventureFloor(s, n, 'fromAbove', createRng(20 + n))
      expect(s.dungeon.theme).toBe('swamp')
      if (n < 6) for (const m of s.dungeon.monsters) expect(monstersData[m.kind].habitats).toContain('swamp')
    }
    expect(s.dungeon.bossId).toBe('boss_1')
  })

  it('plays Village on the cave theme', () => {
    const s = newGame('paladin', createRng(8), 'campaign', 'village')
    enterAdventureFloor(s, 1, 'fromAbove', createRng(21))
    expect(s.dungeon.theme).toBe('cave')
    for (const m of s.dungeon.monsters) expect(monstersData[m.kind].habitats).toContain('cave')
  })

  it('forcing a theme leaves the rest of a seeded dungeon as it was', () => {
    const input = { number: 3, area: 1, playerLevel: 2, learnedSkills: [], seed: 1234 }
    const plain = generateDungeon(input)
    const forced = generateDungeon({ ...input, theme: 'swamp' })
    expect(forced.theme).toBe('swamp')
    expect(forced.tiles).toEqual(plain.tiles)
    expect(forced.portal).toEqual(plain.portal)
  })

  it('keeps the area at 7 at most, so deep boss rooms still find a boss', () => {
    const s = newGame('paladin', createRng(8), 'campaign', 'village')
    s.player.area = 7
    enterAdventureFloor(s, 12, 'fromAbove', createRng(9))
    expect(s.dungeon.bossId).toBe('boss_7')
    expect(s.player.area).toBe(7)
  })

  it('killing boss_7 does not end a campaign', () => {
    const s = newGame('paladin', createRng(8), 'campaign', 'village')
    s.player.area = 7
    enterAdventureFloor(s, 6, 'fromAbove', createRng(9))
    s.player.baseAttack = 99999
    s.selection = { kind: 'monster', id: s.dungeon.monsters[0].id }
    const events = attack(s, fakeRng(0.99, 0.0), { multiplier: 1, ranged: false })
    expect(events.some((e) => e.type === 'monsterDied')).toBe(true)
    expect(events.some((e) => e.type === 'victory')).toBe(false)
    expect(s.phase).toBe('playing')
  })
})

describe('Campaign travel between maps', () => {
  it('after clearing a map, the stairs lead home and the cave opens the next map at floor 1', () => {
    const s = newGame('paladin', createRng(5), 'campaign', 'crypt')
    walkOnto(s, s.dungeon.portal, 10)
    walkOnto(s, s.dungeon.portal, 11)
    expect(s.dungeon.number).toBe(2)
    expect(s.dungeon.theme).toBe('crypt')

    slay(s, CAMPAIGN_KILLS)
    expect(campaign(s).cleared).toBe(true)

    // Going deeper is closed: the down portal of floor 2 brings the hero home
    walkOnto(s, s.dungeon.portal, 12)
    expect(isVillage(s.dungeon)).toBe(true)

    walkOnto(s, s.dungeon.portal, 13)
    expect(s.dungeon.number).toBe(1)
    expect(s.dungeon.theme).toBe('plateau') // crypt is followed by Frozen Village, played on the plateau
    expect(campaign(s)).toMatchObject({ index: 1, kills: 0, cleared: false })
    expect(Object.keys(s.adventure!.floors)).toEqual([])
  })

  it('the up stairs of a deep floor also lead home once the map is cleared', () => {
    const s = newGame('paladin', createRng(6), 'campaign', 'village')
    enterAdventureFloor(s, 3, 'fromAbove', createRng(7))
    campaign(s).kills = CAMPAIGN_KILLS
    campaign(s).cleared = true
    walkOnto(s, s.dungeon.backPortal!, 8)
    expect(isVillage(s.dungeon)).toBe(true)
  })
})
