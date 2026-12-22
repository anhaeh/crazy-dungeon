import { describe, expect, it } from 'vitest'
import { createRng } from '../../src/core/rng'
import { SaveError, decodeSave, encodeSave, snapshot } from '../../src/core/save'
import { enterDungeon, loadGame, newGame } from '../../src/core/state'
import type { SaveData } from '../../src/core/types'

/** A mid-game save: level 5, full bag, 4 skills. */
function typical(): SaveData {
  const s = newGame('wizard', createRng(42))
  enterDungeon(s, 9, 1_234_567_890)
  const d = snapshot(s)
  return {
    ...d, level: 5, exp: 17, nextLevelExp: 25, baseHealth: 82, baseAttack: 9, baseCritical: 0.15,
    damage: 23, gold: 1234, score: 5678, area: 2,
    skills: [{ id: 'storm', charges: 2 }, { id: 'heal', charges: 1 }, { id: 'explosion', charges: 3 }, { id: 'drain_life', charges: 0 }],
    inventory: ['potion', 'bigPotion', 'potion', 'sword2', 'armor1', 'helmet1', 'boots1', 'ring2', 'bow1', 'potion'],
  }
}

/** Encodes arbitrary JSON the way encodeSave does, bypassing SaveData typing. */
const encodeAny = (x: unknown) => encodeSave(x as SaveData)

async function reason(code: string): Promise<string> {
  try {
    await decodeSave(code)
  } catch (e) {
    expect(e).toBeInstanceOf(SaveError)
    return (e as SaveError).reason
  }
  throw new Error('decodeSave accepted the code')
}

describe('snapshot', () => {
  it('is taken on enterDungeon with the area before the boss increment', () => {
    const s = newGame('paladin', createRng(1))
    s.player.gold = 77
    s.player.damage = 5
    enterDungeon(s, 6, 123)
    expect(s.player.area).toBe(2)
    expect(s.entrySnapshot).toMatchObject({ v: 1, classId: 'paladin', area: 1, gold: 77, damage: 5, dungeonNumber: 6, dungeonSeed: 123 })
  })
  it('does not share arrays with the live player', () => {
    const s = newGame('paladin', createRng(1))
    const snap = s.entrySnapshot!
    s.player.inventory.push('potion')
    s.player.skills[0].charges = 0
    expect(snap.inventory).toEqual([])
    expect(snap.skills[0].charges).toBe(3)
  })
})

describe('encodeSave / decodeSave', () => {
  it('round-trips', async () => {
    const d = typical()
    const code = await encodeSave(d)
    expect(code).toMatch(/^[A-Za-z0-9_-]+\.[0-9a-f]{8}$/)
    expect(await decodeSave(code)).toEqual(d)
  })
  it('keeps a typical mid-game code at 400 characters or less', async () => {
    const d = typical()
    expect(d.inventory).toHaveLength(10)
    expect(d.skills.length).toBeGreaterThanOrEqual(4)
    const code = await encodeSave(d)
    expect(code.length).toBeLessThanOrEqual(400)
  })
  it('rejects a code with one character changed as corrupt', async () => {
    const code = await encodeSave(typical())
    for (const i of [0, 10, code.length - 12, code.length - 1]) {
      const c = code[i] === 'A' ? 'B' : 'A'
      expect(await reason(code.slice(0, i) + c + code.slice(i + 1))).toBe('corrupt')
    }
  })
  it('rejects a truncated code as corrupt', async () => {
    const code = await encodeSave(typical())
    expect(await reason(code.slice(0, -1))).toBe('corrupt')
    expect(await reason(code.slice(0, code.length / 2))).toBe('corrupt')
    expect(await reason(code.slice(10))).toBe('corrupt')
  })
  it('rejects garbage as corrupt', async () => {
    for (const g of ['hola', '', '.', 'abc.00000000', '!!!.12345678', 'a'.repeat(5000)])
      expect(await reason(g)).toBe('corrupt')
  })
  it('rejects a well-encoded save of another version as version', async () => {
    expect(await reason(await encodeAny({ ...typical(), v: 2 }))).toBe('version')
  })
  it('round-trips any seed the game can produce (the dev goto hook uses Date.now())', async () => {
    const d = { ...typical(), dungeonSeed: 1_797_881_292_342 }
    expect(await decodeSave(await encodeSave(d))).toEqual(d)
  })
  it('ignores surrounding whitespace (pasted codes)', async () => {
    const d = typical()
    expect(await decodeSave(`  ${await encodeSave(d)}\n`)).toEqual(d)
  })
})

describe('decodeSave shape validation', () => {
  it('accepts every dungeon the game can reach with its area (area = ceil(n / 6), n ≤ 42)', async () => {
    for (const n of [1, 5, 6, 7, 12, 13, 36, 41, 42]) {
      const d = { ...typical(), dungeonNumber: n, area: Math.ceil(n / 6) }
      expect(await decodeSave(await encodeSave(d))).toEqual(d)
    }
  })
  it('accepts the snapshot of every dungeon of a real run (portal after portal, 1..42)', async () => {
    const s = newGame('priest', createRng(9))
    for (let n = 1; n <= 42; n++) {
      if (n > 1) enterDungeon(s, n, 1000 + n)
      expect(await decodeSave(await encodeSave(s.entrySnapshot!))).toEqual(s.entrySnapshot)
    }
  })
  it('loads the dungeon 6 boss room (area 1) through the decode path', async () => {
    const s = newGame('paladin', createRng(1))
    enterDungeon(s, 6, 4242)
    const loaded = loadGame(await decodeSave(await encodeSave(s.entrySnapshot!)))
    expect(loaded.dungeon.bossId).toBe('boss_1')
    expect(loaded.dungeon.tiles).toEqual(s.dungeon.tiles)
    expect(loaded.player.area).toBe(2)
  })
  const bad: [string, Partial<Record<keyof SaveData, unknown>>][] = [
    ['unknown class', { classId: 'necro' }],
    ['non-finite number', { gold: Number.NaN }],
    ['negative gold', { gold: -1 }],
    ['level 0', { level: 0 }],
    ['fractional dungeon number', { dungeonNumber: 2.5 }],
    ['dungeon number 0', { dungeonNumber: 0 }],
    ['negative seed', { dungeonSeed: -1 }],
    ['boss room of an area with no boss (6, area 8)', { dungeonNumber: 6, area: 8 }],
    ['area ahead of the dungeon (1, area 3)', { dungeonNumber: 1, area: 3 }],
    ['area behind the dungeon (13, area 2)', { dungeonNumber: 13, area: 2 }],
    ['dungeon past the last boss', { dungeonNumber: 43, area: 8 }],
    ['level past the cap', { level: 101, nextLevelExp: 505 }],
    ['nextLevelExp not 5 × level', { nextLevelExp: 61 }],
    ['exp at the level-up threshold', { exp: 25 }],
    ['charges above the skill points', { skills: [{ id: 'heal', charges: 3 }] }],
    ['duplicate skills', { skills: [{ id: 'heal', charges: 1 }, { id: 'heal', charges: 2 }] }],
    ['string number', { exp: '3' }],
    ['unknown item', { inventory: ['potion', 'excalibur'] }],
    ['too many items', { inventory: Array(11).fill('potion') }],
    ['unknown skill', { skills: [{ id: 'kamehameha', charges: 1 }] }],
    ['too many skills', { skills: Array(7).fill({ id: 'heal', charges: 1 }) }],
    ['negative charges', { skills: [{ id: 'heal', charges: -1 }] }],
    ['dead on arrival', { damage: 10_000 }],
    ['inventory not an array', { inventory: 'potion' }],
  ]
  it.each(bad)('rejects %s as corrupt', async (_, patch) => {
    expect(await reason(await encodeAny({ ...typical(), ...patch }))).toBe('corrupt')
  })
})

describe('loadGame', () => {
  const mapOf = (s: ReturnType<typeof newGame>) => {
    const { tiles, monsters, npcs, items: floor, portal, playerStart, theme, bossId, wallSprites } = s.dungeon
    return { tiles, monsters, npcs, floor, portal, playerStart, theme, bossId, wallSprites }
  }
  it('regenerates the same dungeon and player as when the dungeon was entered', async () => {
    const s = newGame('archer', createRng(7))
    s.player.gold = 300
    s.player.inventory = ['potion', 'dagger']
    s.player.level = 3
    s.player.nextLevelExp = 15
    enterDungeon(s, 4, 98765)
    const entered = structuredClone({ map: mapOf(s), player: s.player })
    // play on: none of this is saved
    s.player.gold = 0
    s.player.inventory = []
    s.dungeon.monsters.forEach((m) => { m.alive = false })

    const loaded = loadGame(await decodeSave(await encodeSave(s.entrySnapshot!)))
    expect(mapOf(loaded)).toEqual(entered.map)
    expect(loaded.player).toEqual(entered.player)
    expect(loaded.phase).toBe('playing')
    expect(loaded.dungeon.number).toBe(4)
    expect(loaded.entrySnapshot).toEqual(s.entrySnapshot)
    expect(loaded.discovered.size).toBeGreaterThan(0)
  })
  it('regenerates a boss room for the right area and increments the area again', async () => {
    const s = newGame('paladin', createRng(1))
    s.player.area = 2
    enterDungeon(s, 12, 555)
    expect(s.dungeon.bossId).toBe('boss_2')
    const loaded = loadGame(await decodeSave(await encodeSave(s.entrySnapshot!)))
    expect(loaded.dungeon.bossId).toBe('boss_2')
    expect(mapOf(loaded)).toEqual(mapOf(s))
    expect(loaded.player.area).toBe(3)
  })
})
