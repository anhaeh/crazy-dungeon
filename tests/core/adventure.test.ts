import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isVillage, VILLAGE } from '../../src/core/dungeon/village'
import { createRng } from '../../src/core/rng'
import { attack } from '../../src/core/rules/combat'
import { move } from '../../src/core/rules/movement'
import { buyItem, buySkill, npcAction, talk } from '../../src/core/rules/npcs'
import { searchable } from '../../src/core/rules/props'
import { newGame } from '../../src/core/state'
import { key, PORTAL_ID } from '../../src/core/types'
import { props as propsData, skills } from '../../src/data'
import { fakeRng } from './helpers'

const VILLAGERS = ['trainer', 'healer', 'shopkeeper', 'captain'] as const

describe('Adventure Mode village', () => {
  it('starts in a fog-free village with 4 human villagers and no dungeon NPCs or monsters', () => {
    const s = newGame('paladin', createRng(7), 'adventure')
    expect(s.mode).toBe('adventure')
    expect(s.adventure).toEqual({ nextFloor: 1, quest: null, questsDone: 0 })
    expect(isVillage(s.dungeon)).toBe(true)
    expect(s.dungeon.number).toBe(VILLAGE)
    expect(s.dungeon.theme).toBe('village')
    expect(s.fogEnabled).toBe(false)
    expect(s.entrySnapshot).toBeNull()
    expect(s.dungeon.monsters).toEqual([])
    expect(s.dungeon.npcs.map((n) => n.type).sort()).toEqual([...VILLAGERS].sort())
    expect(Object.keys(s.dungeon.props).length).toBeGreaterThan(0)
    // Village props are decorative scenery: valid for the theme, tall ones backed by forest, and not searchable
    for (const [cell, id] of Object.entries(s.dungeon.props)) {
      const def = propsData.village.find((p) => p.id === id)
      expect(def).toBeDefined()
      const [r, c] = cell.split('_').map(Number)
      expect(s.dungeon.tiles[r][c]).not.toBe(1)
      if (def!.tall) expect(s.dungeon.tiles[r - 1][c]).toBe(1)
      expect(searchable(s, cell)).toBe(false)
      expect(cell).not.toBe(key(s.dungeon.portal))
      expect(cell).not.toBe(key(s.dungeon.playerStart))
      expect(s.dungeon.npcs.some((n) => key(n.pos) === cell)).toBe(false)
    }
  })

  it.each(VILLAGERS)('villager "%s" has GIF, sprite sheet in manifest, and portrait', (id) => {
    expect(existsSync(`public/assets/npcs/${id}.gif`)).toBe(true)
    expect(existsSync(`public/assets/npcs/portraits/${id}.png`)).toBe(true)
    const manifest = JSON.parse(readFileSync('public/assets/sprites/manifest.json', 'utf8')) as Record<string, { url: string }>
    expect(manifest[`npcs/${id}`]).toBeDefined()
    expect(existsSync(`public/${manifest[`npcs/${id}`].url}`)).toBe(true)
  })
})

describe('Adventure Mode villagers', () => {
  it('trainer opens shop with unlearned skills and teaches them for gold', () => {
    const s = newGame('paladin', createRng(1), 'adventure')
    const trainer = s.dungeon.npcs.find((n) => n.type === 'trainer')!
    expect(trainer.skills!.length).toBeGreaterThan(0)
    for (const id of trainer.skills!) expect(s.player.skills.some((k) => k.id === id)).toBe(false)

    expect(talk(s, trainer.id, fakeRng(0))).toContainEqual({ type: 'shopOpened', npcId: trainer.id })
    const skillId = trainer.skills![0]
    s.player.gold = skills[skillId].price
    const ev = buySkill(s, trainer.id, skillId)
    expect(ev.some((e) => e.type === 'toast' && e.log === 'buy')).toBe(true)
    expect(s.player.skills.some((k) => k.id === skillId)).toBe(true)
    expect(s.player.gold).toBe(0)
    expect(s.dungeon.npcs.some((n) => n.id === trainer.id)).toBe(true) // stays in village
  })

  it('shopkeeper opens shop with items and sells them for gold', () => {
    const s = newGame('paladin', createRng(2), 'adventure')
    const shop = s.dungeon.npcs.find((n) => n.type === 'shopkeeper')!
    expect(shop.items!.length).toBeGreaterThanOrEqual(4)
    expect(talk(s, shop.id, fakeRng(0))).toContainEqual({ type: 'shopOpened', npcId: shop.id })

    s.player.gold = 1000
    buyItem(s, shop.id, 'potion')
    expect(s.player.inventory).toContain('potion')
    expect(s.player.gold).toBe(750)
  })

  it('healer declines when healthy, heals HP and skill charges for gold when needed, and stays in village', () => {
    const s = newGame('paladin', createRng(3), 'adventure')
    const healer = s.dungeon.npcs.find((n) => n.type === 'healer')!

    const ok = talk(s, healer.id, fakeRng(0))[0]
    expect(ok.type).toBe('npcDialog')
    if (ok.type === 'npcDialog') expect(ok.dialog.options.map((o) => o.action)).toEqual(['close'])

    s.player.damage = 25
    s.player.skills[0].charges = 0
    const poor = talk(s, healer.id, fakeRng(0))[0]
    if (poor.type === 'npcDialog') expect(poor.dialog.options[0].disabled).toBe(true)

    s.player.gold = 100
    const rich = talk(s, healer.id, fakeRng(0))[0]
    if (rich.type === 'npcDialog') expect(rich.dialog.options[0]).toMatchObject({ action: 'payHealer', disabled: false })

    const ev = npcAction(s, healer.id, 'payHealer', fakeRng(0))
    expect(ev).toContainEqual({ type: 'healed', amount: 25 })
    expect(s.player.damage).toBe(0)
    expect(s.player.skills[0].charges).toBe(skills[s.player.skills[0].id].points)
    expect(s.player.gold).toBe(80)
    expect(s.dungeon.npcs.some((n) => n.id === healer.id)).toBe(true)
  })

  it('captain gives a kill quest, tracks monster kills, pays reward, and scales the next quest', () => {
    const s = newGame('paladin', createRng(4), 'adventure')
    const captain = s.dungeon.npcs.find((n) => n.type === 'captain')!

    // Offer quest
    const offer = talk(s, captain.id, fakeRng(0))[0]
    if (offer.type !== 'npcDialog') throw new Error('expected dialog')
    expect(offer.dialog.options.map((o) => o.action)).toContain('acceptQuest')

    // Accept quest
    npcAction(s, captain.id, 'acceptQuest', fakeRng(0))
    const q = s.adventure!.quest!
    expect(q).toEqual({ target: 8, kills: 0, gold: 250, exp: 5 })

    // In-progress dialog
    const mid = talk(s, captain.id, fakeRng(0))[0]
    if (mid.type !== 'npcDialog') throw new Error('expected dialog')
    expect(mid.dialog.options.map((o) => o.action)).toEqual(['close'])

    // Kill monsters in combat to complete the quest
    s.player.baseAttack = 999
    for (let i = 0; i < q.target; i++) {
      s.dungeon.monsters = [{ id: `m${i}`, pos: { r: 1, c: 2 }, kind: 'goblin', level: 1, damage: 0, alive: true }]
      s.selection = { kind: 'monster', id: `m${i}` }
      const ev = attack(s, fakeRng(0.99, 0.0), { multiplier: 1, ranged: false })
      if (i === q.target - 1) expect(ev.some((e) => e.type === 'toast' && e.text.includes('Quest complete'))).toBe(true)
    }
    expect(q.kills).toBe(q.target)

    // Claim reward
    const done = talk(s, captain.id, fakeRng(0))[0]
    if (done.type !== 'npcDialog') throw new Error('expected dialog')
    expect(done.dialog.options.map((o) => o.action)).toEqual(['claimQuest'])

    const goldBefore = s.player.gold
    npcAction(s, captain.id, 'claimQuest', fakeRng(0))
    expect(s.player.gold).toBe(goldBefore + 250)
    expect(s.adventure!.quest).toBeNull()
    expect(s.adventure!.questsDone).toBe(1)

    // Next quest is bigger
    npcAction(s, captain.id, 'acceptQuest', fakeRng(0))
    expect(s.adventure!.quest).toEqual({ target: 12, kills: 0, gold: 400, exp: 8 })
  })
})

describe('Adventure Mode portals', () => {
  it('village portal enters nextFloor; dungeon portal offers Descend or Village and remembers nextFloor', () => {
    const s = newGame('paladin', createRng(5), 'adventure')
    // Step onto village portal
    s.player.pos = { r: s.dungeon.portal.r + 1, c: s.dungeon.portal.c }
    const enter = move(s, 'up', createRng(10))
    expect(enter.some((e) => e.type === 'dungeonEntered')).toBe(true)
    expect(s.dungeon.number).toBe(1)
    expect(s.fogEnabled).toBe(true)
    expect(s.entrySnapshot).toBeNull()

    // Step onto dungeon 1 portal -> opens choice dialog instead of immediately descending
    const p1 = s.dungeon.portal
    // Find a walkable neighbour of portal
    const dirs = [
      { dr: 1, dc: 0, dir: 'up' as const },
      { dr: -1, dc: 0, dir: 'down' as const },
      { dr: 0, dc: 1, dir: 'left' as const },
      { dr: 0, dc: -1, dir: 'right' as const },
    ]
    const step = dirs.find(({ dr, dc }) => s.dungeon.tiles[p1.r + dr]?.[p1.c + dc] !== 1)!
    s.player.pos = { r: p1.r + step.dr, c: p1.c + step.dc }
    s.dungeon.monsters = []
    s.dungeon.npcs = []
    const onPortal = move(s, step.dir, createRng(11))
    expect(s.dungeon.number).toBe(1)
    const dlg = onPortal.find((e) => e.type === 'npcDialog')
    expect(dlg?.type).toBe('npcDialog')
    if (dlg?.type === 'npcDialog') {
      expect(dlg.dialog.npcId).toBe(PORTAL_ID)
      expect(dlg.dialog.options.map((o) => o.action)).toEqual(['returnToVillage', 'descend'])
    }

    // Choose Village -> goes to village, nextFloor becomes 2
    const back = npcAction(s, PORTAL_ID, 'returnToVillage', createRng(12))
    expect(back.some((e) => e.type === 'dungeonEntered')).toBe(true)
    expect(isVillage(s.dungeon)).toBe(true)
    expect(s.adventure!.nextFloor).toBe(2)

    // Re-enter dungeon from village portal -> lands on floor 2
    s.player.pos = { r: s.dungeon.portal.r + 1, c: s.dungeon.portal.c }
    move(s, 'up', createRng(13))
    expect(s.dungeon.number).toBe(2)

    // Choose Descend on floor 2 portal -> lands on floor 3
    s.player.pos = { ...s.dungeon.portal }
    npcAction(s, PORTAL_ID, 'descend', createRng(14))
    expect(s.dungeon.number).toBe(3)
  })
})
