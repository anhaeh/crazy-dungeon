import { createBus, type Bus } from '../../bridge/bus'
import { createController, type Controller } from '../../bridge/controller'
import { computeWallSprites } from '../../core/dungeon/walls'
import { createRng } from '../../core/rng'
import { canUseSkill } from '../../core/rules/skills'
import type { Dungeon, GameEvent, GameState, MonsterState, PlayerState, Pos, Tile } from '../../core/types'
import { heroes, monsters, skills } from '../../data'
import { ATTACK_MS, SKILL_SHEETS } from '../render/hero-pose'

export const PREVIEW_THEME = 'crypt' as const
export const PREVIEW_TARGET_KIND = 'skeleton' as const
export const PREVIEW_TARGET_ID = 'preview_target'
export const PREVIEW_TARGET_LEVEL = 4
export const PREVIEW_PROP_KEY = '1_3'
export const PREVIEW_PROP_ID = 'candelabra'
export const PREVIEW_HERO_POS: Pos = { r: 2, c: 1 }
export const PREVIEW_CENTER_POS: Pos = { r: 2, c: 2 }
export const PREVIEW_TARGET_POS: Pos = { r: 2, c: 2 }

export type PreviewSlotKind = 'attack' | 'skill'

export type PreviewCapability =
  | { supported: true }
  | { supported: false; reason: string }

const SUPPORTED_SKILL_TYPES = new Set(['Melee', 'Range', 'Drain', 'Healing'])
const DEFAULT_RESET_MS = 950
const DEATH_RESET_MS = 1250
const SETTLE_BUFFER_MS = 350

/** Compact 4×4 L-walled crypt room using real dungeon tiles, wall sprites and a glowing candelabra prop. */
export function createPreviewDungeon(withTarget = false): Dungeon {
  const tiles: Tile[][] = [
    [1, 1, 1, 1],
    [1, 0, 0, 0],
    [1, 0, 0, 0],
    [1, 0, 0, 0],
  ]
  const target: MonsterState[] = withTarget
    ? [{
        id: PREVIEW_TARGET_ID,
        pos: { ...PREVIEW_TARGET_POS },
        kind: PREVIEW_TARGET_KIND,
        level: PREVIEW_TARGET_LEVEL,
        damage: 0,
        alive: true,
      }]
    : []
  return {
    number: 1,
    seed: 1337,
    bossId: null,
    theme: PREVIEW_THEME,
    tiles,
    wallSprites: computeWallSprites(tiles),
    portal: { r: 3, c: 3 },
    playerStart: withTarget ? { ...PREVIEW_HERO_POS } : { ...PREVIEW_CENTER_POS },
    monsters: target,
    npcs: [],
    items: {},
    props: { [PREVIEW_PROP_KEY]: PREVIEW_PROP_ID },
  }
}

/** Checks whether an active skill has real core rules and a real animation sheet for `classId`. */
export function canPreviewSkill(classId: string, skillId: string): PreviewCapability {
  const def = skills[skillId]
  if (!def) return { supported: false, reason: 'Skill data is unavailable.' }
  if (!SUPPORTED_SKILL_TYPES.has(def.type)) {
    return { supported: false, reason: 'Live arena preview is not supported for this skill type.' }
  }
  const hasSheet = SKILL_SHEETS.some((s) => s.hero === classId && s.skill === skillId)
  if (!hasSheet) {
    return { supported: false, reason: 'No dedicated in-engine animation is available for this skill yet.' }
  }
  return { supported: true }
}

/** Total animation duration (ms) from the real sprite sheet timings. */
export function previewActionDurationMs(classId: string, kind: PreviewSlotKind, skillId?: string): number {
  if (kind === 'skill' && skillId) {
    const sheet = SKILL_SHEETS.find((s) => s.hero === classId && s.skill === skillId)
    if (sheet) return sheet.ms.reduce((sum, ms) => sum + ms, 0)
  }
  return ATTACK_MS.reduce((sum, ms) => sum + ms, 0)
}

/** Whether the preview slot needs a live practice monster on the adjacent tile. */
export function slotUsesTarget(kind: PreviewSlotKind, skillId?: string): boolean {
  if (kind === 'attack') return true
  if (!skillId) return true
  return skills[skillId]?.type !== 'Healing'
}

/**
 * Builds an isolated `GameState` strictly for the class-select combat preview.
 * Uses the real hero stats, starting skills, crypt walls/props and practice Skeleton,
 * without touching any active run, save, campaign state or game balance.
 */
export function createPreviewState(classId: string, kind: PreviewSlotKind, skillId?: string): GameState {
  const hero = heroes[classId]
  if (!hero) throw new Error(`Unknown class: ${classId}`)
  const withTarget = slotUsesTarget(kind, skillId)
  const skillDef = skillId ? skills[skillId] : undefined
  const needsWound = kind === 'skill' && (skillDef?.type === 'Healing' || skillDef?.type === 'Drain')
  const dungeon = createPreviewDungeon(withTarget)
  const player: PlayerState = {
    classId,
    pos: { ...dungeon.playerStart },
    level: 1,
    exp: 0,
    nextLevelExp: 5,
    baseHealth: hero.initialStats.health,
    baseAttack: hero.initialStats.attack,
    baseCritical: hero.initialStats.critical,
    damage: needsWound ? Math.max(1, Math.ceil(hero.initialStats.health * 0.35)) : 0,
    gold: 0,
    score: 0,
    area: 1,
    skills: hero.skills.map((id) => ({ id, charges: skills[id].points })),
    inventory: [],
  }
  return {
    phase: 'playing',
    mode: 'classic',
    adventure: null,
    player,
    dungeon,
    searched: new Map(),
    discovered: new Set(),
    fogEnabled: false,
    selection: withTarget ? { kind: 'monster', id: PREVIEW_TARGET_ID } : null,
    entrySnapshot: null,
  }
}

/** Summarizes the real `GameEvent`s emitted by one sandbox action into a concise readout. */
export function formatPreviewOutcome(events: readonly GameEvent[], kind: PreviewSlotKind, skillId?: string): string {
  const parts: string[] = []
  const dmg = events.find((e): e is Extract<GameEvent, { type: 'damageDealt' }> => e.type === 'damageDealt')
  const heal = events.find((e): e is Extract<GameEvent, { type: 'healed' }> => e.type === 'healed')
  const counter = events.find((e): e is Extract<GameEvent, { type: 'playerDamaged' }> => e.type === 'playerDamaged')
  const killed = events.some((e) => e.type === 'monsterDied')
  const label = kind === 'skill' && skillId ? (skills[skillId]?.name ?? skillId) : 'Basic Attack'

  if (dmg) parts.push(`-${dmg.amount}${dmg.critical ? ' CRIT' : ''}`)
  if (heal) parts.push(`+${heal.amount} HP`)
  if (killed) parts.push(`${monsters[PREVIEW_TARGET_KIND].name} defeated`)
  else if (counter) parts.push(`Counter -${counter.amount}`)
  else if (kind === 'skill' && skillId && skills[skillId]?.type === 'Range') parts.push('No counter')

  return parts.length ? `${label}: ${parts.join(' · ')}` : `${label} ready`
}

export interface PreviewSlotCallbacks {
  /** Fired whenever the slot resets to idle (class change, skill change, or post-action restore). */
  onReset?(): void
  /** Fired whenever busy state, selection or outcome text changes. */
  onChange?(): void
}

export interface PreviewSlot {
  readonly kind: PreviewSlotKind
  readonly bus: Bus
  getClassId(): string | null
  getSkillId(): string | undefined
  getState(): GameState | null
  getController(): Controller | null
  isBusy(): boolean
  getOutcome(): string
  getCapability(): PreviewCapability
  configure(classId: string | null, skillId?: string): void
  trigger(): boolean
  cancel(): void
  dispose(): void
}

/**
 * Isolated controller + timer gate for one preview diorama (`attack` or `skill`).
 * Replays real core rules (`confirm` / `useSkill`), blocks overlapping clicks while animating,
 * resets safely after completion, and cancels everything on class switch or unmount.
 */
export function createPreviewSlot(kind: PreviewSlotKind, callbacks: PreviewSlotCallbacks = {}, seedBase = 101): PreviewSlot {
  const bus = createBus()
  let classId: string | null = null
  let skillId: string | undefined
  let state: GameState | null = null
  let controller: Controller | null = null
  let busy = false
  let outcome = ''
  let disposed = false
  let seedCounter = seedBase
  let resetTimer: ReturnType<typeof setTimeout> | undefined

  const clearTimer = () => {
    if (resetTimer !== undefined) {
      clearTimeout(resetTimer)
      resetTimer = undefined
    }
  }

  const buildFresh = (keepOutcome = false) => {
    if (!classId) {
      state = null
      controller = null
      if (!keepOutcome) outcome = ''
      return
    }
    state = createPreviewState(classId, kind, skillId)
    seedCounter += 17
    controller = createController(state, bus, createRng(seedCounter))
    if (!keepOutcome) outcome = ''
  }

  const getCapability = (): PreviewCapability => {
    if (!classId) return { supported: false, reason: 'Select a class first.' }
    if (kind === 'attack') return { supported: true }
    if (!skillId) return { supported: false, reason: 'Select an active skill.' }
    return canPreviewSkill(classId, skillId)
  }

  const cancel = () => {
    clearTimer()
    controller?.clearPending()
    if (busy) {
      busy = false
      callbacks.onChange?.()
    }
  }

  return {
    kind,
    bus,
    getClassId: () => classId,
    getSkillId: () => skillId,
    getState: () => state,
    getController: () => controller,
    isBusy: () => busy,
    getOutcome: () => outcome,
    getCapability,
    configure(nextClassId, nextSkillId) {
      if (disposed) return
      clearTimer()
      controller?.clearPending()
      busy = false
      classId = nextClassId
      skillId = kind === 'skill' ? nextSkillId : undefined
      buildFresh(false)
      callbacks.onReset?.()
      callbacks.onChange?.()
    },
    trigger() {
      if (disposed || busy || !classId || !state || !controller) return false
      const cap = getCapability()
      if (!cap.supported) return false
      if (kind === 'skill' && (!skillId || !canUseSkill(state, skillId))) return false

      const captured: GameEvent[] = []
      const captureTypes: GameEvent['type'][] = ['damageDealt', 'healed', 'playerDamaged', 'monsterDied']
      const offs = captureTypes.map((t) => bus.on(t, (e) => captured.push(e)))
      busy = true
      callbacks.onChange?.()
      try {
        if (kind === 'attack') controller.dispatch({ kind: 'confirm' })
        else controller.dispatch({ kind: 'skill', id: skillId! })
      } finally {
        for (const off of offs) off()
      }

      outcome = formatPreviewOutcome(captured, kind, skillId)
      callbacks.onChange?.()

      const actionMs = previewActionDurationMs(classId, kind, skillId)
      const died = captured.some((e) => e.type === 'monsterDied')
      const resetDelay = Math.max(actionMs + SETTLE_BUFFER_MS, died ? DEATH_RESET_MS : DEFAULT_RESET_MS)
      clearTimer()
      resetTimer = setTimeout(() => {
        resetTimer = undefined
        if (disposed) return
        busy = false
        buildFresh(true)
        callbacks.onReset?.()
        callbacks.onChange?.()
      }, resetDelay)
      return true
    },
    cancel,
    dispose() {
      if (disposed) return
      disposed = true
      clearTimer()
      controller?.clearPending()
      busy = false
      state = null
      controller = null
    },
  }
}
