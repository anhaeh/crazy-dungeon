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

export const walkSheet = (heroKey: string) => `${heroKey}_walk`
export const walkAnim = (heroKey: string, dir: Dir, pose: WalkPose) => `${walkSheet(heroKey)}/${dir}/${pose}`

export const attackSheet = (heroKey: string) => `${heroKey}_attack`
export const attackAnim = (heroKey: string, dir: Dir) => `${attackSheet(heroKey)}/${dir}`
export const deathSheet = (heroKey: string) => `${heroKey}_death`

/** Direction from one cell to another, along the longer axis. */
export function dirTo(from: Pos, to: Pos): Dir {
  const [dr, dc] = [to.r - from.r, to.c - from.c]
  if (Math.abs(dc) > Math.abs(dr)) return dc < 0 ? 'left' : 'right'
  return dr < 0 ? 'up' : 'down'
}

interface Anims { exists(key: string): boolean; get(key: string): { frames: unknown[] } | undefined }
interface Animated {
  play(config: { key: string; startFrame?: number }): unknown
  on(event: string, fn: (anim: { key: string }) => void): unknown
}
/** Phaser's `Animations.Events.ANIMATION_COMPLETE`; a literal keeps this file free of Phaser. */
const ANIMATION_COMPLETE = 'animationcomplete'
/** What each hero sprite can play besides its front-facing loop. */
export interface Moves { walks: boolean; attacks: boolean; dies: boolean }

/**
 * Which way the hero looks and which foot goes next, for both the 2D and the 3D view.
 * Heroes without a charset keep their front-facing loop.
 */
export class HeroPose {
  private facing: Dir = 'down'
  private foot: 0 | 1 = 0
  private dead = false

  /** `restFrame`: frame of the front-facing loop to resume from, so the hero doesn't blink after every step. */
  constructor(private sprite: Animated, private heroKey: string, private can: Moves, private restFrame = 0) {
    // A step taken mid-swing replaces the animation, so this only runs for swings that end.
    sprite.on(ANIMATION_COMPLETE, (anim) => { if (anim.key.startsWith(`${attackSheet(heroKey)}/`)) this.idle() })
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

  /** Swings the weapon and returns to idle by itself. False if the hero has no attack animation. */
  attack(dir: Dir): boolean {
    if (!this.can.attacks) return false
    this.facing = dir
    this.sprite.play({ key: attackAnim(this.heroKey, dir) })
    return true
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
  const can = {
    walks: anims.exists(walkAnim(heroKey, 'down', 'stand')),
    attacks: anims.exists(attackAnim(heroKey, 'down')),
    dies: anims.exists(deathSheet(heroKey)),
  }
  return new HeroPose(sprite, heroKey, can, lastFrame)
}
