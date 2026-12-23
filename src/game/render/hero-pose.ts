import type { Dir, Pos } from '../../core/types'

/** Hero step between two tiles; the spec caps it at 200 ms. */
export const MOVE_MS = 150

/** Heroes with a walk charset, `heroes/<id>_walk.png`: one row per `WALK_ROWS`, frames stand, step, stand, other step. */
export const WALKERS = ['paladin', 'wizard', 'priest', 'archer'] as const
export const WALK_ROWS: readonly Dir[] = ['down', 'left', 'right', 'up']
export const WALK_COLS = 4
export const WALK_FRAME_PX = 16

export type WalkPose = 'stand' | 'step0' | 'step1'
/** Charset column where each pose starts; a step is followed by the standing frame. */
export const WALK_POSES: Record<WalkPose, number> = { stand: 0, step0: 1, step1: 3 }

/**
 * Heroes with an attack sheet, `heroes/<id>_attack.png`: rows as in `WALK_ROWS`, one column per `ATTACK_MS`.
 * Frames are larger than the hero to fit the weapon; the feet stay at the bottom centre.
 */
export const ATTACKERS = ['paladin', 'wizard', 'priest', 'archer'] as const
export const ATTACK_FRAME = { frameWidth: 32, frameHeight: 24 } as const
/** Wind-up, strike and recovery. */
export const ATTACK_MS = [60, 120, 80] as const

/** Heroes with a death sheet, `heroes/<id>_death.png`: a single row, one column per `DEATH_MS`, framed as the attack. */
export const DIERS = ['paladin', 'wizard', 'priest', 'archer'] as const
/** Stagger, knees, falling, down, bleeding; the last frame stays. Must end before the end screen shows up. */
export const DEATH_MS = [140, 180, 120, 140, 100] as const

/**
 * Skills with their own sheet, `heroes/<hero>_<skill>.png`, framed as the attack with one column per `ms`.
 * `turns`: rows as in `WALK_ROWS`, played instead of the attack; otherwise a single front-facing row.
 */
export const SKILL_SHEETS: readonly { hero: string; skill: string; ms: readonly number[]; turns: boolean }[] = [
  { hero: 'paladin', skill: 'fury_attack', ms: [90, 70, 70, 120, 80], turns: true },
  { hero: 'paladin', skill: 'heal', ms: [100, 100, 140, 140, 120, 100], turns: false },
  { hero: 'wizard', skill: 'explosion', ms: [100, 80, 110, 110, 90], turns: true },
  { hero: 'wizard', skill: 'storm', ms: [110, 80, 80, 120, 90], turns: true },
  { hero: 'priest', skill: 'drain_life', ms: [100, 90, 90, 110, 130], turns: true },
  { hero: 'priest', skill: 'heal', ms: [100, 100, 140, 140, 120, 100], turns: false },
  { hero: 'archer', skill: 'double_arrow', ms: [110, 70, 90, 80, 80], turns: true },
  { hero: 'archer', skill: 'bones_breaker', ms: [90, 110, 60, 130, 90], turns: true },
]

export const walkSheet = (heroKey: string) => `${heroKey}_walk`
export const walkAnim = (heroKey: string, dir: Dir, pose: WalkPose) => `${walkSheet(heroKey)}/${dir}/${pose}`

export const attackSheet = (heroKey: string) => `${heroKey}_attack`
export const attackAnim = (heroKey: string, dir: Dir) => `${attackSheet(heroKey)}/${dir}`
export const deathSheet = (heroKey: string) => `${heroKey}_death`
export const skillSheet = (heroKey: string, skill: string) => `${heroKey}_${skill}`
/** Without `dir`, the animation of a skill that doesn't turn. */
export const skillAnim = (heroKey: string, skill: string, dir?: Dir) => skillSheet(heroKey, skill) + (dir ? `/${dir}` : '')

/** Direction from one cell to another, along the longer axis. */
export function dirTo(from: Pos, to: Pos): Dir {
  const [dr, dc] = [to.r - from.r, to.c - from.c]
  if (Math.abs(dc) > Math.abs(dr)) return dc < 0 ? 'left' : 'right'
  return dr < 0 ? 'up' : 'down'
}

export interface Anims { exists(key: string): boolean; get(key: string): { frames: unknown[] } | undefined }
export interface Animated {
  play(config: { key: string; startFrame?: number }): unknown
  on(event: string, fn: (anim: { key: string }) => void): unknown
}
/** Phaser's `Animations.Events.ANIMATION_COMPLETE`; a literal keeps this file free of Phaser. */
export const ANIMATION_COMPLETE = 'animationcomplete'
/** What each hero sprite can play besides its front-facing loop. */
export interface Moves {
  walks: boolean; attacks: boolean; dies: boolean
  /** Skills with a sheet that turns (`strikes`) and with a front-facing one (`casts`). */
  strikes: readonly string[]; casts: readonly string[]
}

/**
 * Which way the hero looks and which foot goes next, for both the 2D and the 3D view.
 * Heroes without a charset keep their front-facing loop.
 */
export class HeroPose {
  private facing: Dir = 'down'
  private foot: 0 | 1 = 0
  private dead = false
  /** Attack or skill being played, which returns to idle when it ends. */
  private action = ''

  /** `restFrame`: frame of the front-facing loop to resume from, so the hero doesn't blink after every step. */
  constructor(private sprite: Animated, private heroKey: string, private can: Moves, private restFrame = 0) {
    // A step taken mid-swing replaces the animation, so this only runs for swings that end.
    sprite.on(ANIMATION_COMPLETE, (anim) => { if (anim.key === this.action) this.idle() })
  }

  /** Turns on the spot. */
  face(dir: Dir): void {
    if (this.dead || dir === this.facing) return
    this.facing = dir
    this.idle()
  }

  /** Plays one step, alternating feet; call `idle` once the hero arrives. */
  step(dir: Dir): void {
    this.facing = dir
    if (!this.can.walks) return
    this.sprite.play({ key: walkAnim(this.heroKey, dir, this.foot ? 'step1' : 'step0') })
    this.foot = this.foot ? 0 : 1
  }

  /** Swings the weapon, or strikes with `skill` if it has its own animation. False if the hero has neither. */
  attack(dir: Dir, skill?: string): boolean {
    const strikes = skill !== undefined && this.can.strikes.includes(skill)
    if (!strikes && !this.can.attacks) return false
    this.facing = dir
    this.act(strikes ? skillAnim(this.heroKey, skill, dir) : attackAnim(this.heroKey, dir))
    return true
  }

  /** Plays a skill without a target facing front, then looks where it did before. Skills without an animation do nothing. */
  cast(skill: string): void {
    if (this.can.casts.includes(skill)) this.act(skillAnim(this.heroKey, skill))
  }

  private act(key: string): void {
    this.action = key
    this.sprite.play({ key })
  }

  /** Collapses and stays down: nothing else plays afterwards. Heroes without a death animation keep standing. */
  die(): void {
    if (!this.can.dies) return
    this.dead = true
    this.sprite.play({ key: deathSheet(this.heroKey) })
  }

  idle(): void {
    if (this.dead || !this.can.walks) return
    if (this.facing === 'down') this.sprite.play({ key: this.heroKey, startFrame: this.restFrame })
    else this.sprite.play({ key: walkAnim(this.heroKey, this.facing, 'stand') })
  }
}

/** Pose for a freshly created hero sprite, already playing its front-facing loop. */
export function createHeroPose(anims: Anims, sprite: Animated, heroKey: string): HeroPose {
  const lastFrame = (anims.get(heroKey)?.frames.length ?? 1) - 1
  const skills = SKILL_SHEETS.filter((s) => `heroes/${s.hero}` === heroKey && anims.exists(skillAnim(heroKey, s.skill, s.turns ? 'down' : undefined)))
  const can = {
    walks: anims.exists(walkAnim(heroKey, 'down', 'stand')),
    attacks: anims.exists(attackAnim(heroKey, 'down')),
    dies: anims.exists(deathSheet(heroKey)),
    strikes: skills.filter((s) => s.turns).map((s) => s.skill),
    casts: skills.filter((s) => !s.turns).map((s) => s.skill),
  }
  return new HeroPose(sprite, heroKey, can, lastFrame)
}
