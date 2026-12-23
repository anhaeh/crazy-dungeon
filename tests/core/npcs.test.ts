import { describe, expect, it } from 'vitest'
import { monsters } from '../../src/data'
import { buyItem, buySkill, npcAction, talk } from '../../src/core/rules/npcs'
import { INVENTORY_MAX } from '../../src/core/rules/inventory'
import type { GameEvent, GameState, NpcState, NpcType } from '../../src/core/types'
import { fakeRng, setup } from './helpers'

const toasts = (e: GameEvent[]) => e.filter((x) => x.type === 'toast').map((x) => (x as { text: string }).text)
/** Log kind of the toast with this text; undefined when it isn't logged. */
const logOf = (e: GameEvent[], text: string) => (e.find((x) => x.type === 'toast' && x.text === text) as { log?: string } | undefined)?.log
const dialogOf = (e: GameEvent[]) => (e.find((x) => x.type === 'npcDialog') as Extract<GameEvent, { type: 'npcDialog' }>).dialog
function withNpc(type: NpcType, extra: Partial<NpcState> = {}): [GameState, NpcState] {
  const s = setup()
  const n: NpcState = { id: 'n1', pos: { r: 1, c: 1 }, type, ...extra }
  s.dungeon.npcs = [n]
  return [s, n]
}
const full = (s: GameState) => { s.player.inventory = Array(INVENTORY_MAX).fill('dagger') }

describe('talk', () => {
  it('unknown npc -> []', () => {
    const [s] = withNpc('viking')
    expect(talk(s, 'nope', fakeRng(0))).toEqual([])
  })
  it('necromancer Fog turns fog off', () => {
    const [s] = withNpc('necromancer')
    const rng = { ...fakeRng(0), pick: <T,>(a: readonly T[]) => a.find((x) => (x as { action: string }).action === 'Fog')! }
    const ev = talk(s, 'n1', rng)
    expect(s.fogEnabled).toBe(false)
    expect(ev.some((e) => e.type === 'fogChanged')).toBe(true)
    expect(toasts(ev)).toContain('All the fog on the map is dissipated')
    expect(dialogOf(ev).options.map((o) => o.action)).toEqual(['close'])
  })
  it('necromancer Key with full inventory delivers nothing', () => {
    const [s] = withNpc('necromancer')
    full(s)
    const rng = { ...fakeRng(0), pick: <T,>(a: readonly T[]) => a.find((x) => (x as { action: string }).action === 'Key')! }
    const ev = talk(s, 'n1', rng)
    expect(s.player.inventory.length).toBe(INVENTORY_MAX)
    expect(toasts(ev)).toContain('Your inventory is full')
  })
  it('necromancer Key with room gives key; Gold gives gold', () => {
    const [s] = withNpc('necromancer')
    const pick = (act: string) => ({ ...fakeRng(0), pick: <T,>(a: readonly T[]) => a.find((x) => (x as { action: string }).action === act)! })
    talk(s, 'n1', pick('Key'))
    expect(s.player.inventory).toEqual(['key'])
    talk(s, 'n1', pick('Gold'))
    expect(s.player.gold).toBe(11)
    talk(s, 'n1', pick('Score'))
    expect(s.player.score).toBe(51)
  })
  it('chest options depend on key', () => {
    const [s] = withNpc('chest')
    expect(dialogOf(talk(s, 'n1', fakeRng(0))).options.map((o) => o.action)).toEqual(['breakChest', 'close'])
    s.player.inventory = ['key']
    expect(dialogOf(talk(s, 'n1', fakeRng(0))).options.map((o) => o.action)).toEqual(['breakChest', 'openChest'])
  })
  it('viking cost scales with level capped at 5 and disables without gold', () => {
    const [s] = withNpc('viking')
    s.player.level = 8
    let d = dialogOf(talk(s, 'n1', fakeRng(0)))
    expect(d.text).toContain('500 gold')
    expect(d.options.find((o) => o.action === 'payViking')!.disabled).toBe(true)
    s.player.gold = 500
    d = dialogOf(talk(s, 'n1', fakeRng(0)))
    expect(d.options.find((o) => o.action === 'payViking')!.disabled).toBeFalsy()
  })
  it('zombie announces boss; boss_7 as final boss', () => {
    const [s] = withNpc('zombie')
    s.player.area = 2
    expect(dialogOf(talk(s, 'n1', fakeRng(0))).text).toContain(monsters.boss_2.name)
    s.player.area = 7
    expect(dialogOf(talk(s, 'n1', fakeRng(0))).text).toMatch(/final/i)
  })
  it('highlights the key facts, always as they appear in the text', () => {
    const talkTo = (type: NpcType, prep: (s: GameState) => void = () => {}) => {
      const [s] = withNpc(type)
      prep(s)
      const d = dialogOf(talk(s, 'n1', fakeRng(0)))
      for (const hl of d.highlights ?? []) expect(d.text).toContain(hl)
      return d.highlights
    }
    expect(talkTo('zombie', (s) => { s.player.area = 2 })).toEqual(['5 floors down', monsters.boss_2.name])
    expect(talkTo('zombie', (s) => { s.player.area = 7 })).toEqual(['5 floors down', monsters.boss_7.name])
    expect(talkTo('viking', (s) => { s.player.level = 8 })).toEqual(['+3%', '500 gold coins'])
    expect(talkTo('monk', (s) => { s.player.level = 1 })).toEqual(['100 gold coins'])
    expect(talkTo('chest')).toBeUndefined()
  })
  it('merchant emits shopOpened', () => {
    const [s] = withNpc('merchant')
    expect(talk(s, 'n1', fakeRng(0))).toContainEqual({ type: 'shopOpened', npcId: 'n1' })
  })
})

describe('npcAction', () => {
  it('payViking raises crit by .03, charges, removes npc', () => {
    const [s] = withNpc('viking')
    s.player.gold = 150
    const before = s.player.baseCritical
    const ev = npcAction(s, 'n1', 'payViking', fakeRng(0))
    expect(s.player.baseCritical).toBeCloseTo(before + 0.03)
    expect(s.player.gold).toBe(50)
    expect(s.dungeon.npcs).toEqual([])
    expect(ev).toContainEqual({ type: 'npcRemoved', npcId: 'n1' })
    expect(toasts(ev)).toEqual(expect.arrayContaining(['Your critical chance has increased.', 'The viking has suddenly escaped.']))
  })
  it('pay without gold does nothing', () => {
    const [s] = withNpc('viking')
    expect(npcAction(s, 'n1', 'payViking', fakeRng(0))).toEqual([])
    expect(s.dungeon.npcs.length).toBe(1)
  })
  it('payMonk recharges skills', () => {
    const [s] = withNpc('monk')
    s.player.gold = 100
    s.player.skills.forEach((k) => (k.charges = 0))
    npcAction(s, 'n1', 'payMonk', fakeRng(0))
    expect(s.player.skills.every((k) => k.charges > 0)).toBe(true)
    expect(s.player.gold).toBe(0)
    expect(s.dungeon.npcs).toEqual([])
  })
  it('openChest without key does nothing', () => {
    const [s] = withNpc('chest')
    expect(npcAction(s, 'n1', 'openChest', fakeRng(0))).toEqual([])
    expect(s.dungeon.npcs.length).toBe(1)
  })
  it('openChest consumes key, rewards, removes chest without escaped toast', () => {
    const [s] = withNpc('chest')
    s.player.inventory = ['key']
    // rng.int(0,2)=0 -> earnItem, pick -> first (potion)
    const ev = npcAction(s, 'n1', 'openChest', fakeRng(0))
    expect(s.player.inventory).toEqual(['potion'])
    expect(s.dungeon.npcs).toEqual([])
    expect(toasts(ev)).toContain('Player receive a Potion')
    expect(toasts(ev).some((t) => t.includes('escaped'))).toBe(false)
  })
  it('openChest with a full inventory holding the key still gets the item reward (the key frees a slot)', () => {
    const [s] = withNpc('chest')
    full(s)
    s.player.inventory[INVENTORY_MAX - 1] = 'key'
    const ev = npcAction(s, 'n1', 'openChest', fakeRng(0))
    expect(s.player.inventory).toHaveLength(INVENTORY_MAX)
    expect(s.player.inventory).not.toContain('key')
    expect(s.player.inventory).toContain('potion')
    expect(toasts(ev)).toContain('Player receive a Potion')
    expect(toasts(ev)).not.toContain('Your inventory is full')
  })
  it('chest experience reward levels up with >=', () => {
    const [s] = withNpc('chest')
    s.player.inventory = ['key']
    s.player.exp = 0
    s.player.nextLevelExp = 5
    const rng = { ...fakeRng(0), int: (a: number, b: number) => b }
    const ev = npcAction(s, 'n1', 'openChest', rng)
    expect(toasts(ev)).toContain('Player gain more experience')
    expect(s.player.level).toBe(2)
  })
  it('chest score reward', () => {
    const [s] = withNpc('chest')
    s.player.inventory = ['key']
    const rng = { ...fakeRng(0), int: (_a: number, b: number) => (b === 2 ? 1 : 0) }
    const ev = npcAction(s, 'n1', 'openChest', rng)
    expect(s.player.score).toBe(250)
    expect(toasts(ev)).toContain('Player receive 250 points')
  })
  it('breakChest', () => {
    const [s] = withNpc('chest')
    const ev = npcAction(s, 'n1', 'breakChest', fakeRng(0))
    expect(toasts(ev)).toContain('You hit the chest and explode into pieces along with its contents.')
    expect(s.dungeon.npcs).toEqual([])
  })
  it.each(['necromancer', 'zombie'] as const)('close: the %s leaves', (type) => {
    const [s] = withNpc(type)
    const ev = npcAction(s, 'n1', 'close', fakeRng(0))
    expect(toasts(ev)).toContain(`The ${type} has suddenly escaped.`)
    expect(ev).toContainEqual({ type: 'npcRemoved', npcId: 'n1' })
    expect(s.dungeon.npcs).toEqual([])
  })
  it.each(['viking', 'monk', 'chest', 'merchant'] as const)('close: the %s stays', (type) => {
    const [s] = withNpc(type)
    expect(npcAction(s, 'n1', 'close', fakeRng(0))).toEqual([])
    expect(s.dungeon.npcs.length).toBe(1)
  })
})

describe('shop', () => {
  it('buyItem with full inventory does not charge', () => {
    const [s] = withNpc('merchant', { items: ['dagger'], skills: [] })
    full(s); s.player.gold = 9999
    const ev = buyItem(s, 'n1', 'dagger')
    expect(s.player.gold).toBe(9999)
    expect(toasts(ev)).toEqual(['Your inventory is full'])
  })
  it('buyItem without gold', () => {
    const [s] = withNpc('merchant', { items: ['dagger'], skills: [] })
    expect(toasts(buyItem(s, 'n1', 'dagger'))).toEqual(['Insufficient gold'])
  })
  it('buyItem success removes stock', () => {
    const [s, n] = withNpc('merchant', { items: ['dagger', 'dagger'], skills: [] })
    s.player.gold = 400
    const ev = buyItem(s, 'n1', 'dagger')
    expect(s.player.gold).toBe(100)
    expect(s.player.inventory).toEqual(['dagger'])
    expect(n.items).toEqual(['dagger'])
    expect(toasts(ev)).toEqual(['Player bought Dagger'])
  })
  it('buyItem for item not in stock -> []', () => {
    const [s] = withNpc('merchant', { items: [], skills: [] })
    s.player.gold = 999
    expect(buyItem(s, 'n1', 'dagger')).toEqual([])
  })
  it('buySkill adds full charges, charges gold, removes stock', () => {
    const [s, n] = withNpc('merchant', { items: [], skills: ['heal'] })
    s.player.skills = []
    s.player.gold = 1000
    const ev = buySkill(s, 'n1', 'heal')
    expect(s.player.skills).toEqual([{ id: 'heal', charges: 2 }])
    expect(s.player.gold).toBe(300)
    expect(n.skills).toEqual([])
    expect(toasts(ev)).toEqual(['Player bought Divine healing'])
  })
  it('buySkill with 6 skills / no gold', () => {
    const [s] = withNpc('merchant', { items: [], skills: ['heal'] })
    s.player.skills = Array.from({ length: 6 }, (_, i) => ({ id: `x${i}`, charges: 1 }))
    s.player.gold = 1000
    expect(toasts(buySkill(s, 'n1', 'heal'))).toEqual(["You can't learn more skills"])
    expect(s.player.gold).toBe(1000)
    s.player.skills = []
    s.player.gold = 0
    expect(toasts(buySkill(s, 'n1', 'heal'))).toEqual(['Insufficient gold'])
  })
})

describe('quest log kinds', () => {
  const necro = (act: string) => {
    const [s] = withNpc('necromancer')
    return talk(s, 'n1', { ...fakeRng(0), pick: <T,>(a: readonly T[]) => a.find((x) => (x as { action: string }).action === act)! })
  }
  it('necromancer gifts', () => {
    expect(logOf(necro('Gold'), 'Player receive 11 gold')).toBe('gold')
    expect(logOf(necro('Score'), 'Player receive 51 points')).toBe('npc')
    expect(logOf(necro('Potion'), 'Player receive a Potion')).toBe('pickup')
    expect(logOf(necro('Fog'), 'All the fog on the map is dissipated')).toBe('npc')
  })
  it('chest', () => {
    const [s] = withNpc('chest')
    expect(logOf(npcAction(s, 'n1', 'breakChest', fakeRng(0)), 'You hit the chest and explode into pieces along with its contents.')).toBe('npc')
    const open = (reward: number) => {
      const [o] = withNpc('chest')
      o.player.inventory = ['key']
      return npcAction(o, 'n1', 'openChest', { ...fakeRng(0), int: () => reward })
    }
    expect(logOf(open(1), 'Player receive 250 points')).toBe('npc')
    expect(logOf(open(2), 'Player gain more experience')).toBe('npc')
  })
  it('viking and monk', () => {
    const pay = (type: 'viking' | 'monk') => {
      const [s] = withNpc(type)
      s.player.gold = 9999
      return npcAction(s, 'n1', type === 'viking' ? 'payViking' : 'payMonk', fakeRng(0))
    }
    expect(logOf(pay('viking'), 'Your critical chance has increased.')).toBe('npc')
    expect(logOf(pay('viking'), 'The viking has suddenly escaped.')).toBe('npc')
    expect(logOf(pay('monk'), 'Your skills have been restored.')).toBe('npc')
  })
  it('purchases are logged, refused ones are not', () => {
    const [s] = withNpc('merchant', { items: ['dagger'], skills: ['heal'] })
    s.player.gold = 0
    expect(buyItem(s, 'n1', 'dagger')).toEqual([{ type: 'toast', text: 'Insufficient gold' }])
    s.player.gold = 9999
    expect(buyItem(s, 'n1', 'dagger')).toEqual([{ type: 'toast', text: 'Player bought Dagger', log: 'buy' }])
    expect(buySkill(s, 'n1', 'heal')).toEqual([{ type: 'toast', text: 'Player bought Divine healing', log: 'buy' }])
  })
})
