import * as Phaser from 'phaser'
import { TILE } from '../zoom'
import { DEPTH } from './relief'
import { STAR_FRAMES, starTexture } from './star-texture'
import { wrap, type Zone } from './stars'

const MAX = 80
const LIFE = { min: 4000, max: 12000 } // ms
const FILL_STEP = 100 // ms

/** Stars behind the map, seen wherever it is fogged. A few follow the camera: those left behind come back ahead. */
export class Stars2D {
  private emitter: Phaser.GameObjects.Particles.ParticleEmitter
  private zone: Zone = { x: 0, z: 0, w: 0, d: 0 }

  constructor(private scene: Phaser.Scene) {
    this.emitter = scene.add.particles(0, 0, starTexture(scene), {
      frame: STAR_FRAMES,
      maxAliveParticles: MAX,
      frequency: (LIFE.min + LIFE.max) / 2 / MAX,
      lifespan: LIFE,
      speed: 0,
      alpha: { onEmit: () => 0, onUpdate: (_p, _k, t) => Math.sin(Math.PI * t) },
      emitZone: { type: 'random', source: { getRandomPoint: (p) => this.randomPoint(p) } },
    }).setDepth(DEPTH.fog)
  }

  /** Fills the sky around the camera at once, with stars of every age. */
  reset(): void {
    this.zone = this.view()
    this.emitter.killAll()
    this.emitter.fastForward(LIFE.max, FILL_STEP)
  }

  update(): void {
    const from = this.zone
    const to = this.view()
    if (to.w !== from.w || to.d !== from.d) return this.reset()
    if (to.x === from.x && to.z === from.z) return
    this.zone = to
    this.emitter.forEachAlive(this.keepInView, this)
  }

  private keepInView(p: Phaser.GameObjects.Particles.Particle): void {
    p.x = wrap(p.x, this.zone.x, this.zone.w)
    p.y = wrap(p.y, this.zone.z, this.zone.d)
  }

  /** What the camera shows plus a tile per side, in whole px so the stars stay on the pixel grid. */
  private view(): Zone {
    const cam = this.scene.cameras.main
    const size = (px: number) => 2 * Math.ceil(px / cam.zoom / 2 + TILE)
    return {
      x: Math.round(cam.scrollX + cam.width / 2), z: Math.round(cam.scrollY + cam.height / 2),
      w: size(cam.width), d: size(cam.height),
    }
  }

  private randomPoint(p: Phaser.Types.Math.Vector2Like): void {
    const { x, z, w, d } = this.zone
    p.x = Math.floor(x + (Math.random() - 0.5) * w)
    p.y = Math.floor(z + (Math.random() - 0.5) * d)
  }
}
