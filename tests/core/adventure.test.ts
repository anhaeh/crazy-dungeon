import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { generateDungeon } from '../../src/core/dungeon/generate'
import { CAVE_RETURN, isVillage, VILLAGE } from '../../src/core/dungeon/village'
import { createRng } from '../../src/core/rng'
import { attack } from '../../src/core/rules/combat'
import { move } from '../../src/core/rules/movement'
import { buyItem, buySkill, npcAction, talk } from '../../src/core/rules/npcs'
import { FORAGE_PROPS, searchable, searchProp } from '../../src/core/rules/props'
import { enterAdventureFloor, newGame } from '../../src/core/state'
import { key } from '../../src/core/types'
import type { Dir, Dungeon, Pos } from '../../src/core/types'
import { monsters as monstersData, npcs as npcsData, props as propsData, skills } from '../../src/data'
import { fakeRng } from './helpers'

const VILLAGERS = ['trainer', 'mage', 'healer', 'shopkeeper', 'captain'] as const

/** Cells reachable on foot from `start` (blocking on walls, props and NPCs, while still touching NPCs). */
function reachable(d: Dungeon, start: Pos): Set<string> {
  const blocked = new Set([...Object.keys(d.props), ...d.npcs.map((n) => key(n.pos))])
  const seen = new Set([key(start)])
  const queue = [start]
  while (queue.length) {
    const p = queue.pop()!
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = { r: p.r + dr, c: p.c + dc }
      const t = d.tiles[q.r]?.[q.c]
      if (t === undefined || t === 1 || seen.has(key(q))) continue
      seen.add(key(q))
      if (!blocked.has(key(q))) queue.push(q)
    }
  }
  return seen
}

/** Finds a walkable step onto `target` from one of its 4 neighbours. */
function stepOnto(d: Dungeon, target: Pos): { from: Pos; dir: Dir } {
  const dirs: { dr: number; dc: number; dir: Dir }[] = [
    { dr: 1, dc: 0, dir: 'up' },
    { dr: -1, dc: 0, dir: 'down' },
    { dr: 0, dc: 1, dir: 'left' },
    { dr: 0, dc: -1, dir: 'right' },
  ]
  for (const { dr, dc, dir } of dirs) {
    const from = { r: target.r + dr, c: target.c + dc }
    const t = d.tiles[from.r]?.[from.c]
    if (t !== undefined && t !== 1 && !d.props[key(from)]) return { from, dir }
  }
  throw new Error(`No walkable neighbour around ${key(target)}`)
}

describe('Adventure Mode village', () => {
  it('starts in a fog-free village with 5 human villagers, 2x2 fountain/houses, and an exterior cave', () => {
    const s = newGame('paladin', createRng(7), 'adventure')
    expect(s.mode).toBe('adventure')
    expect(s.adventure).toEqual({ floors: {}, quest: null, questsDone: 0 })
    expect(isVillage(s.dungeon)).toBe(true)
    expect(s.dungeon.number).toBe(VILLAGE)
    expect(s.dungeon.theme).toBe('village')
    expect(s.fogEnabled).toBe(false)
    expect(s.entrySnapshot).toBeNull()
    expect(s.dungeon.monsters).toEqual([])
    expect(s.dungeon.npcs.map((n) => n.type).sort()).toEqual([...VILLAGERS].sort())
    expect(s.dungeon.tiles[s.dungeon.portal.r][s.dungeon.portal.c]).toBe('C')

    // Every 2x2 structure (fountain + 5 varied houses) is placed
    for (const prefix of ['fountain', 'armory', 'guardhouse', 'shop', 'tower', 'herbalist']) {
      for (const q of ['nw', 'ne', 'sw', 'se'])
        expect(Object.values(s.dungeon.props)).toContain(`${prefix}_${q}`)
    }

    // Village props: only fruit-bearing bushes/trees are harvestable, never blocking NPCs/portal/start
    for (const [cell, id] of Object.entries(s.dungeon.props)) {
      const def = propsData.village.find((p) => p.id === id)
      expect(def).toBeDefined()
      const [r, c] = cell.split('_').map(Number)
      expect(s.dungeon.tiles[r][c]).not.toBe(1)
      expect(searchable(s, cell)).toBe(FORAGE_PROPS.has(id))
      expect(cell).not.toBe(key(s.dungeon.portal))
      expect(cell).not.toBe(key(s.dungeon.playerStart))
      expect(s.dungeon.npcs.some((n) => key(n.pos) === cell)).toBe(false)
    }

    // Fruits are harvested from bushes/trees, not scattered loose on the ground
    expect(s.dungeon.items).toEqual({})
    const bushes = Object.entries(s.dungeon.props).filter(([, id]) => FORAGE_PROPS.has(id)).map(([cell]) => cell)
    expect(bushes.length).toBeGreaterThanOrEqual(6)

    // Every villager, the exterior cave, the cave return landing and every fruit bush are reachable from playerStart
    const seen = reachable(s.dungeon, s.dungeon.playerStart)
    for (const n of s.dungeon.npcs) expect(seen.has(key(n.pos))).toBe(true)
    expect(seen.has(key(s.dungeon.portal))).toBe(true)
    expect(seen.has(key(CAVE_RETURN))).toBe(true)
    for (const cell of bushes) expect(seen.has(cell)).toBe(true)
  })

  it('harvests wild fruit from a village berry bush once per visit and respawns bushes on re-entry', () => {
    const s = newGame('paladin', createRng(101), 'adventure')
    const bushCell = Object.entries(s.dungeon.props).find(([, id]) => id === 'berry_bush')![0]
    expect(searchable(s, bushCell)).toBe(true)

    const ev = searchProp(s, bushCell, fakeRng(0.2))
    expect(ev.some((e) => e.type === 'propSearched' && e.itemId === 'wild_berry')).toBe(true)
    expect(s.player.inventory).toEqual(['wild_berry'])
    expect(searchable(s, bushCell)).toBe(false) // already picked this visit

    // Non-fruit village props cannot be searched
    const fountainCell = Object.entries(s.dungeon.props).find(([, id]) => id === 'fountain_nw')![0]
    expect(searchable(s, fountainCell)).toBe(false)

    // Re-entering the village with a fresh seed moves and respawns outskirts bushes/logs/stumps
    const b = newGame('paladin', createRng(202), 'adventure')
    expect(Object.keys(s.dungeon.props).sort()).not.toEqual(Object.keys(b.dungeon.props).sort())
  })

  it.each(VILLAGERS)('villager "%s" has GIF, sprite sheet in manifest, and portrait', (id) => {
    expect(existsSync(`public/assets/npcs/${id}.gif`)).toBe(true)
    expect(existsSync(`public/assets/npcs/portraits/${id}.png`)).toBe(true)
    const manifest = JSON.parse(readFileSync('public/assets/sprites/manifest.json', 'utf8')) as Record<string, { url: string }>
    expect(manifest[`npcs/${id}`]).toBeDefined()
    expect(existsSync(`public/${manifest[`npcs/${id}`].url}`)).toBe(true)
  })

  it('has voxel cave entrance, voxel stairs-up, animated fountain FX, and fruit icons on disk', () => {
    expect(existsSync('public/assets/terrains/cave_voxel.png')).toBe(true)
    expect(existsSync('public/assets/terrains/stairs_up_voxel.png')).toBe(true)
    expect(existsSync('public/assets/terrains/village/fountain_fx.png')).toBe(true)
    expect(existsSync('public/assets/items/wild_berry.png')).toBe(true)
    expect(existsSync('public/assets/items/forest_apple.png')).toBe(true)
  })
})

describe('Adventure Mode villagers', () => {
  it('trainer teaches martial skills and mage teaches magic skills', () => {
    const s = newGame('paladin', createRng(1), 'adventure')
    const trainer = s.dungeon.npcs.find((n) => n.type === 'trainer')!
    const mage = s.dungeon.npcs.find((n) => n.type === 'mage')!

    // Paladin starts with fury_attack (martial) and heal (magic)
    expect(trainer.skills!.every((id) => npcsData.trainer.pool.includes(id))).toBe(true)
    expect(trainer.skills).not.toContain('fury_attack')
    expect(mage.skills!.every((id) => npcsData.mage.pool.includes(id))).toBe(true)
    expect(mage.skills).not.toContain('heal')

    expect(talk(s, trainer.id, fakeRng(0))).toContainEqual({ type: 'shopOpened', npcId: trainer.id })
    expect(talk(s, mage.id, fakeRng(0))).toContainEqual({ type: 'shopOpened', npcId: mage.id })

    const martialId = trainer.skills![0]
    const magicId = mage.skills![0]
    s.player.gold = skills[martialId].price + skills[magicId].price

    buySkill(s, trainer.id, martialId)
    buySkill(s, mage.id, magicId)
    expect(s.player.skills.some((k) => k.id === martialId)).toBe(true)
    expect(s.player.skills.some((k) => k.id === magicId)).toBe(true)
    expect(s.player.gold).toBe(0)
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

    const offer = talk(s, captain.id, fakeRng(0))[0]
    if (offer.type !== 'npcDialog') throw new Error('expected dialog')
    expect(offer.dialog.options.map((o) => o.action)).toContain('acceptQuest')

    npcAction(s, captain.id, 'acceptQuest', fakeRng(0))
    const q = s.adventure!.quest!
    expect(q).toEqual({ target: 8, kills: 0, gold: 250, exp: 5 })

    const mid = talk(s, captain.id, fakeRng(0))[0]
    if (mid.type !== 'npcDialog') throw new Error('expected dialog')
    expect(mid.dialog.options.map((o) => o.action)).toEqual(['close'])

    s.player.baseAttack = 999
    for (let i = 0; i < q.target; i++) {
      s.dungeon.monsters = [{ id: `m${i}`, pos: { r: 1, c: 2 }, kind: 'goblin', level: 1, damage: 0, alive: true }]
      s.selection = { kind: 'monster', id: `m${i}` }
      const ev = attack(s, fakeRng(0.99, 0.0), { multiplier: 1, ranged: false })
      if (i === q.target - 1) expect(ev.some((e) => e.type === 'toast' && e.text.includes('Quest complete'))).toBe(true)
    }
    expect(q.kills).toBe(q.target)

    const done = talk(s, captain.id, fakeRng(0))[0]
    if (done.type !== 'npcDialog') throw new Error('expected dialog')
    expect(done.dialog.options.map((o) => o.action)).toEqual(['claimQuest'])

    const goldBefore = s.player.gold
    npcAction(s, captain.id, 'claimQuest', fakeRng(0))
    expect(s.player.gold).toBe(goldBefore + 250)
    expect(s.adventure!.quest).toBeNull()
    expect(s.adventure!.questsDone).toBe(1)

    npcAction(s, captain.id, 'acceptQuest', fakeRng(0))
    expect(s.adventure!.quest).toEqual({ target: 12, kills: 0, gold: 400, exp: 8 })
  })
})

describe('Adventure Mode cave and multi-floor navigation', () => {
  it('cave enters floor 1 with stairs up against a wall; deeper floors & boss rooms also place stairs up on a wall and preserve state', () => {
    const s = newGame('paladin', createRng(5), 'adventure')

    // Enter floor 1 through the exterior village cave
    const enterStep = stepOnto(s.dungeon, s.dungeon.portal)
    s.player.pos = enterStep.from
    const enter1 = move(s, enterStep.dir, createRng(10))
    expect(enter1.some((e) => e.type === 'dungeonEntered')).toBe(true)
    expect(s.dungeon.number).toBe(1)
    expect(s.dungeon.backPortal).toBeDefined()
    const stairs1 = s.dungeon.backPortal!
    // Inside the dungeon, floor 1 shows stairs going up ('U') backed by a wall
    expect(s.dungeon.tiles[stairs1.r][stairs1.c]).toBe('U')
    expect(s.dungeon.tiles[stairs1.r - 1][stairs1.c]).toBe(1)
    expect(Math.abs(s.player.pos.r - stairs1.r) + Math.abs(s.player.pos.c - stairs1.c)).toBeLessThanOrEqual(1)

    // Kill a monster on floor 1 to verify persistence
    const slainId = s.dungeon.monsters[0].id
    s.dungeon.monsters[0].alive = false
    const floor1Seed = s.dungeon.seed

    // Descend to floor 2 via floor 1's down stairs ('P')
    s.dungeon.monsters = s.dungeon.monsters.filter((m) => m.id === slainId)
    s.dungeon.npcs = []
    const downStep = stepOnto(s.dungeon, s.dungeon.portal)
    s.player.pos = downStep.from
    move(s, downStep.dir, createRng(11))
    expect(s.dungeon.number).toBe(2)
    expect(s.dungeon.backPortal).toBeDefined()
    const up2 = s.dungeon.backPortal!
    expect(s.dungeon.tiles[up2.r][up2.c]).toBe('U')
    expect(s.dungeon.tiles[up2.r - 1][up2.c]).toBe(1)

    // Climb back up to floor 1 via floor 2's up stairs ('U')
    s.dungeon.monsters = []
    s.dungeon.npcs = []
    const upStep = stepOnto(s.dungeon, up2)
    s.player.pos = upStep.from
    move(s, upStep.dir, createRng(12))
    expect(s.dungeon.number).toBe(1)
    expect(s.dungeon.seed).toBe(floor1Seed)
    expect(s.dungeon.monsters.find((m) => m.id === slainId)?.alive).toBe(false)
    // Lands next to floor 1's down portal
    expect(Math.abs(s.player.pos.r - s.dungeon.portal.r) + Math.abs(s.player.pos.c - s.dungeon.portal.c)).toBeLessThanOrEqual(1)

    // Exit floor 1 back to the village via floor 1's stairs up ('U')
    const backToVillage = stepOnto(s.dungeon, stairs1)
    s.player.pos = backToVillage.from
    move(s, backToVillage.dir, createRng(13))
    expect(isVillage(s.dungeon)).toBe(true)
    expect(s.player.pos).toEqual(CAVE_RETURN)

    // Boss room (floor 6) also places stairs up against a north wall
    enterAdventureFloor(s, 6, 'fromAbove', createRng(14))
    const up6 = s.dungeon.backPortal!
    expect(s.dungeon.tiles[up6.r][up6.c]).toBe('U')
    expect(s.dungeon.tiles[up6.r - 1][up6.c]).toBe(1)
  })

  it('Classic Mode dungeons do not have a cave exit or up stairs', () => {
    const s = newGame('paladin', createRng(9), 'classic')
    expect(s.dungeon.number).toBe(1)
    expect(s.dungeon.backPortal).toBeUndefined()
    for (const row of s.dungeon.tiles) {
      expect(row).not.toContain('C')
      expect(row).not.toContain('U')
    }
    // Descending to floor 2 in classic also has no up stairs
    s.dungeon.monsters = []
    s.dungeon.npcs = []
    const step = stepOnto(s.dungeon, s.dungeon.portal)
    s.player.pos = step.from
    move(s, step.dir, createRng(10))
    expect(s.dungeon.number).toBe(2)
    expect(s.dungeon.backPortal).toBeUndefined()
    for (const row of s.dungeon.tiles) expect(row).not.toContain('U')
  })

  it('Adventure Mode themes regular monsters and boss rooms to their habitats while Classic Mode keeps the full mix', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const adv = generateDungeon({ number: 1, area: 1, playerLevel: 1, learnedSkills: [], seed, themed: true })
      expect(adv.monsters.length).toBeGreaterThan(0)
      for (const m of adv.monsters) {
        expect(monstersData[m.kind].habitats).toContain(adv.theme)
      }
    }
    // Fire Elemental (boss_3) always gets an inferno boss room in Adventure Mode
    for (let seed = 1; seed <= 10; seed++) {
      const boss3 = generateDungeon({ number: 18, area: 3, playerLevel: 5, learnedSkills: [], seed, themed: true })
      expect(boss3.theme).toBe('inferno')
    }
    // Classic Mode ignores habitats and mixes all monster kinds across themes
    let sawCrossTheme = false
    for (let seed = 1; seed <= 20; seed++) {
      const classic = generateDungeon({ number: 1, area: 1, playerLevel: 1, learnedSkills: [], seed })
      if (classic.monsters.some((m) => !monstersData[m.kind].habitats.includes(classic.theme))) {
        sawCrossTheme = true
        break
      }
    }
    expect(sawCrossTheme).toBe(true)
  })

  it('only Adventure Mode builds swamp floors, and they are filled with swamp creatures', () => {
    const swamps = []
    for (let seed = 1; seed <= 60; seed++) {
      const input = { number: 2, area: 1, playerLevel: 1, learnedSkills: [], seed }
      expect(generateDungeon(input).theme).not.toBe('swamp')
      const adv = generateDungeon({ ...input, themed: true })
      if (adv.theme === 'swamp') swamps.push(adv)
    }
    expect(swamps.length).toBeGreaterThan(0)
    for (const d of swamps) {
      const swampProps = propsData.swamp.map((p) => p.id)
      for (const id of Object.values(d.props)) expect(swampProps).toContain(id)
      for (const m of d.monsters) expect(monstersData[m.kind].habitats).toContain('swamp')
    }
  })
})
