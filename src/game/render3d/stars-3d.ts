import * as Phaser from 'phaser'
import type { GameState } from '../../core/types'
import { isFogged } from '../render/relief'
import { STAR_FRAMES, STAR_PX, starTexture } from '../render/star-texture'
import { wrap, type Zone } from '../render/stars'
import { TILE } from '../zoom'
import { STAR_Y, starZone } from './geometry'

const MAX = 300
const LIFE = { min: 4000, max: 12000 } // ms
const BIRTH_EVERY = LIFE.max / MAX // so a star is always dead by the time its place is reused

interface Star { x: number; z: number; born: number; life: number; frame: Phaser.Textures.Frame }

/**
 * Stars floating halfway up the walls over the fogged cells. The GPU animates them in one draw call; scripts
 * write one now and then, and all of them only when the hero moves or the fog changes.
 */
export class Stars3D {
  private emitter: Phaser.GameObjects.ParticleEmitter3D
  private frames: Phaser.Textures.Frame[]
  private stars: Star[] = [] // oldest first
  private zone: Zone = { x: 0, z: 0, w: 0, d: 0 }
  private state?: GameState
  private seen = ''
  private now = 0
  private nextBirth = 0

  constructor(scene: Phaser.Scene, private world: Phaser.GameObjects.World3D) {
    this.emitter = world.addParticles(0, STAR_Y, 0, starTexture(scene), {
      frame: STAR_FRAMES,
      emitting: false,
      maxParticles: MAX,
      speed: 0,
      size: STAR_PX / TILE,
      alpha: { start: 1, end: 0 },
      blendMode: 'ADD',
    })
    this.frames = this.emitter.frames.slice()
  }

  /** Fills the sky around the hero at once, with stars of every age. */
  reset(s: GameState): void {
    this.zone = this.zoneOf(s)
    this.stars = Array.from({ length: MAX }, (_, i) => this.newStar(this.now - (MAX - i) * BIRTH_EVERY))
    this.nextBirth = this.now + BIRTH_EVERY
    this.redraw(s)
  }

  /** Follows the hero and leaves the discovered cells clear. Stars left behind come back ahead. */
  sync(s: GameState): void {
    const to = this.zoneOf(s)
    if (to.w !== this.zone.w || to.d !== this.zone.d) return this.reset(s)
    if (to.x === this.zone.x && to.z === this.zone.z && this.seen === fogId(s)) return
    this.zone = to
    for (const star of this.stars) {
      star.x = wrap(star.x, to.x, to.w)
      star.z = wrap(star.z, to.z, to.d)
    }
    this.redraw(s)
  }

  /** `delta` in ms: the same the world gives its particles. */
  update(delta: number): void {
    this.now += delta
    for (; this.nextBirth <= this.now; this.nextBirth += BIRTH_EVERY) {
      const star = this.newStar(this.nextBirth)
      this.stars.shift()
      this.stars.push(star)
      this.draw(star)
    }
  }

  private redraw(s: GameState): void {
    this.state = s
    this.seen = fogId(s)
    this.emitter.killAll()
    for (const star of this.stars) this.draw(star)
  }

  private draw({ x, z, born, life, frame }: Star): void {
    if (this.now - born >= life || !this.state || !isFogged(this.state, { r: Math.round(z), c: Math.round(x) })) return
    this.emitter.frames[0] = frame
    this.emitter.frames.length = 1
    this.emitter.lifespan.min = this.emitter.lifespan.max = life
    this.emitter.emitParticle(1, x, STAR_Y, z, (this.now - born) / 1000)
  }

  private newStar(born: number): Star {
    const { x, z, w, d } = this.zone
    return {
      x: x + (Math.random() - 0.5) * w, z: z + (Math.random() - 0.5) * d,
      born, life: Phaser.Math.Between(LIFE.min, LIFE.max), frame: Phaser.Utils.Array.GetRandom(this.frames),
    }
  }

  private zoneOf({ player: { pos } }: GameState): Zone {
    return starZone(pos.c, pos.r, this.world.width, this.world.height)
  }
}

/** Changes whenever the fogged cells of a dungeon do. */
const fogId = (s: GameState) => `${s.fogEnabled}|${s.discovered.size}`
