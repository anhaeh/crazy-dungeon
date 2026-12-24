import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GameEvent } from '../../src/core/types'
import { heroes, skills } from '../../src/data'
import {
  canPreviewSkill, createPreviewSlot, createPreviewState, PREVIEW_TARGET_ID,
} from '../../src/game/preview/sandbox'

afterEach(() => {
  vi.useRealTimers()
})

describe('class preview sandbox', () => {
  it('supports every starting active skill of all 4 classes and honestly rejects unsupported ones', () => {
    for (const [classId, hero] of Object.entries(heroes)) {
      for (const skillId of hero.skills) {
        expect(canPreviewSkill(classId, skillId)).toEqual({ supported: true })
      }
    }
    expect(canPreviewSkill('paladin', 'explosion').supported).toBe(false)
    expect(canPreviewSkill('wizard', 'nonexistent_skill').supported).toBe(false)
  })

  it('creates isolated state with real hero stats and appropriate target/wound setup per skill type', () => {
    const palAtk = createPreviewState('paladin', 'attack')
    expect(palAtk.player.baseHealth).toBe(heroes.paladin.initialStats.health)
    expect(palAtk.player.baseAttack).toBe(heroes.paladin.initialStats.attack)
    expect(palAtk.player.damage).toBe(0)
    expect(palAtk.dungeon.monsters).toHaveLength(1)
    expect(palAtk.selection).toEqual({ kind: 'monster', id: PREVIEW_TARGET_ID })
    expect(palAtk.entrySnapshot).toBeNull()

    const palHeal = createPreviewState('paladin', 'skill', 'heal')
    expect(palHeal.player.damage).toBeGreaterThan(0)
    expect(palHeal.dungeon.monsters).toHaveLength(0)
    expect(palHeal.selection).toBeNull()

    const priestDrain = createPreviewState('priest', 'skill', 'drain_life')
    expect(priestDrain.player.damage).toBeGreaterThan(0)
    expect(priestDrain.dungeon.monsters).toHaveLength(1)
  })

  it('executes real basic attacks and active skills for each class without mutating game data', () => {
    vi.useFakeTimers()

    // Paladin basic attack (melee -> deals damage + takes counterattack)
    const atkSlot = createPreviewSlot('attack')
    const atkEvents: GameEvent[] = []
    atkSlot.bus.on('damageDealt', (e) => atkEvents.push(e))
    atkSlot.bus.on('playerDamaged', (e) => atkEvents.push(e))
    atkSlot.configure('paladin')
    expect(atkSlot.trigger()).toBe(true)
    expect(atkEvents.some((e) => e.type === 'damageDealt' && e.amount >= heroes.paladin.initialStats.attack)).toBe(true)
    expect(atkEvents.some((e) => e.type === 'playerDamaged')).toBe(true)
    expect(atkSlot.isBusy()).toBe(true)
    // Overlapping trigger is blocked while animating
    expect(atkSlot.trigger()).toBe(false)
    atkSlot.dispose()

    // Wizard Explosion (Range -> deals 2x damage with NO counterattack)
    const wizSlot = createPreviewSlot('skill')
    const wizEvents: GameEvent[] = []
    wizSlot.bus.on('damageDealt', (e) => wizEvents.push(e))
    wizSlot.bus.on('playerDamaged', (e) => wizEvents.push(e))
    wizSlot.configure('wizard', 'explosion')
    expect(wizSlot.trigger()).toBe(true)
    expect(wizEvents.some((e) => e.type === 'damageDealt' && e.skill === 'explosion')).toBe(true)
    expect(wizEvents.some((e) => e.type === 'playerDamaged')).toBe(false)
    expect(wizSlot.getOutcome()).toContain('No counter')
    wizSlot.dispose()

    // Priest Drain Life (Drain -> deals damage AND restores HP)
    const priestSlot = createPreviewSlot('skill')
    const priestEvents: GameEvent[] = []
    priestSlot.bus.on('damageDealt', (e) => priestEvents.push(e))
    priestSlot.bus.on('healed', (e) => priestEvents.push(e))
    priestSlot.configure('priest', 'drain_life')
    expect(priestSlot.trigger()).toBe(true)
    expect(priestEvents.some((e) => e.type === 'damageDealt' && e.skill === 'drain_life')).toBe(true)
    expect(priestEvents.some((e) => e.type === 'healed' && e.skill === 'drain_life' && e.amount > 0)).toBe(true)
    priestSlot.dispose()

    // Paladin Divine Healing (Healing -> restores 20% HP, no monster damage)
    const healSlot = createPreviewSlot('skill')
    const healEvents: GameEvent[] = []
    healSlot.bus.on('healed', (e) => healEvents.push(e))
    healSlot.configure('paladin', 'heal')
    expect(healSlot.trigger()).toBe(true)
    const expectedHeal = Math.ceil(heroes.paladin.initialStats.health * skills.heal.counter)
    expect(healEvents).toEqual([{ type: 'healed', amount: expectedHeal, skill: 'heal' }])
    healSlot.dispose()

    // Archer Double Arrow (Range -> no counter)
    const archSlot = createPreviewSlot('skill')
    const archEvents: GameEvent[] = []
    archSlot.bus.on('damageDealt', (e) => archEvents.push(e))
    archSlot.bus.on('playerDamaged', (e) => archEvents.push(e))
    archSlot.configure('archer', 'double_arrow')
    expect(archSlot.trigger()).toBe(true)
    expect(archEvents.some((e) => e.type === 'damageDealt' && e.skill === 'double_arrow')).toBe(true)
    expect(archEvents.some((e) => e.type === 'playerDamaged')).toBe(false)
    archSlot.dispose()
  })

  it('resets safely to idle after completion and cancels timers cleanly on class switch or dispose', () => {
    vi.useFakeTimers()
    const onReset = vi.fn()
    const slot = createPreviewSlot('skill', { onReset })
    slot.configure('paladin', 'fury_attack')
    onReset.mockClear()

    expect(slot.trigger()).toBe(true)
    expect(slot.isBusy()).toBe(true)
    const damagedMonster = slot.getState()!.dungeon.monsters[0].damage
    expect(damagedMonster).toBeGreaterThan(0)

    vi.advanceTimersByTime(1500)
    expect(slot.isBusy()).toBe(false)
    expect(onReset).toHaveBeenCalledOnce()
    // Monster HP & skill charges are restored cleanly after reset
    expect(slot.getState()!.dungeon.monsters[0].damage).toBe(0)
    expect(slot.getState()!.player.skills[0].charges).toBe(skills.fury_attack.points)

    // Rapid class switch cancels pending reset from previous class
    expect(slot.trigger()).toBe(true)
    onReset.mockClear()
    slot.configure('wizard', 'storm')
    expect(slot.isBusy()).toBe(false)
    expect(slot.getClassId()).toBe('wizard')
    expect(onReset).toHaveBeenCalledOnce()
    onReset.mockClear()
    vi.advanceTimersByTime(2000)
    expect(onReset).not.toHaveBeenCalled()

    // Dispose cancels any pending action timer and refuses further triggers
    expect(slot.trigger()).toBe(true)
    onReset.mockClear()
    slot.dispose()
    vi.advanceTimersByTime(2000)
    expect(onReset).not.toHaveBeenCalled()
    expect(slot.trigger()).toBe(false)
  })
})
