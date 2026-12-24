import type { Dir } from '../../core/types'
import { ANIMATION_COMPLETE } from './hero-pose'
import type { Anims, Animated } from './hero-pose'

/**
 * Rows of a turn sheet, `monsters/<image>_turn.png`: facing down is the monster's own loop. Each row has that loop's
 * frames, with the same size, timing and motion.
 */
export const TURN_ROWS: readonly Dir[] = ['left', 'right', 'up']

/** Every monster's attack sheet, `monsters/<image>_attack.png`: rows as the heroes' attack, one column per `ms` (wind-up, strike, recovery). */
export const MONSTER_ATTACKS: readonly { image: string; ms: readonly number[] }[] = [
  { image: 'Bat', ms: [90, 120, 90] },
  { image: 'DarkBasilisk', ms: [130, 150, 110] },
  { image: 'BlackKnight', ms: [130, 130, 110] },
  { image: 'Boss_1', ms: [160, 160, 110] },
  { image: 'FireElemental', ms: [130, 150, 110] },
  { image: 'Goblin', ms: [100, 130, 90] },
  { image: 'GoblinArcher', ms: [110, 120, 90] },
  { image: 'GoblinBrute', ms: [140, 150, 110] },
  { image: 'GoblinMage', ms: [120, 140, 100] },
  { image: 'GoblinMarauder', ms: [100, 130, 90] },
  { image: 'GoblinRogue', ms: [85, 110, 80] },
  { image: 'GoblinShaman', ms: [120, 140, 100] },
  { image: 'Golem', ms: [150, 150, 120] },
  { image: 'GremblinArcher', ms: [110, 120, 90] },
  { image: 'GremblinBrute', ms: [140, 150, 110] },
  { image: 'GremblinMage', ms: [120, 140, 100] },
  { image: 'GremblinRogue', ms: [85, 110, 80] },
  { image: 'GremblinShaman', ms: [120, 140, 100] },
  { image: 'Gorgon', ms: [120, 150, 100] },
  { image: 'IceGolem', ms: [140, 160, 120] },
  { image: 'Imp', ms: [100, 120, 90] },
  { image: 'IronGolem', ms: [140, 150, 110] },
  { image: 'Leech', ms: [110, 130, 100] },
  { image: 'Lizardman', ms: [110, 110, 90] },
  { image: 'MalignCrocodile', ms: [140, 130, 110] },
  { image: 'ScaledSerpent', ms: [130, 140, 110] },
  { image: 'Skeleton', ms: [110, 130, 90] },
  { image: 'SkeletonArcher', ms: [110, 120, 90] },
  { image: 'SkeletonBerserker', ms: [90, 120, 90] },
  { image: 'SkeletonGravedigger', ms: [140, 150, 110] },
  { image: 'SkeletonKnight', ms: [130, 140, 110] },
  { image: 'SkeletonLancer', ms: [110, 110, 90] },
  { image: 'SkeletonMage', ms: [120, 140, 100] },
  { image: 'TarCobra', ms: [120, 130, 100] },
  { image: 'TormentedSlimeAmber', ms: [130, 140, 110] },
  { image: 'TormentedSlimeGreen', ms: [120, 140, 100] },
  { image: 'TormentedSlimePurple', ms: [120, 140, 100] },
  { image: 'Viper', ms: [120, 120, 100] },
]

/** An attack frame leaves half the monster's height around its own one, except below the feet. */
export function monsterAttackFrame({ frameWidth, frameHeight }: { frameWidth: number; frameHeight: number }) {
  const margin = Math.ceil(frameHeight / 2)
  return { frameWidth: frameWidth + 2 * margin, frameHeight: frameHeight + margin }
}

export const turnSheet = (monsterKey: string) => `${monsterKey}_turn`
export const turnAnim = (monsterKey: string, dir: Dir) => `${turnSheet(monsterKey)}/${dir}`
export const monsterAttackSheet = (monsterKey: string) => `${monsterKey}_attack`
export const monsterAttackAnim = (monsterKey: string, dir: Dir) => `${monsterAttackSheet(monsterKey)}/${dir}`

/** Which way a monster looks, for both views. Without the sheets it keeps its front-facing loop. */
export class MonsterPose {
  private facing: Dir = 'down'
  private attacking = false

  /** `sprite` must already be playing its loop, `monsterKey`. */
  constructor(private anims: Anims, private sprite: Animated, private monsterKey: string) {
    // A death that cuts the attack short replaces the animation, so this only runs for attacks that end.
    sprite.on(ANIMATION_COMPLETE, (anim) => {
      if (!anim.key.startsWith(`${monsterAttackSheet(monsterKey)}/`)) return
      this.attacking = false
      this.idle()
    })
  }

  /** Turns on the spot; during an attack, once it ends. */
  face(dir: Dir): void {
    if (dir === this.facing) return
    this.facing = dir
    if (!this.attacking) this.idle()
  }

  attack(dir: Dir): void {
    this.face(dir)
    const key = monsterAttackAnim(this.monsterKey, dir)
    if (!this.anims.exists(key)) return
    this.attacking = true
    this.sprite.play({ key })
  }

  private idle(): void {
    const turned = turnAnim(this.monsterKey, this.facing)
    this.sprite.play({ key: this.anims.exists(turned) ? turned : this.monsterKey })
  }
}
