import * as Phaser from 'phaser'
import type { Pos } from '../../core/types'
import { PIXEL_FONT } from '../scenes/BootScene'
import { FLOAT_MS, HIT_FLASH, RATTLE } from '../render/fx'
import { computeZoom, TILE } from '../zoom'
import type { View3D } from './entity-layer-3d'
import { STRETCH } from './geometry'
import { Pending } from './pending'

const SELECT_KEY = 'world3d:select'
const SELECT_Y = 0.03 // over the blob shadows
const FLOAT_RISE = 12
const DEATH_FADE_MS = 300
const POP_MS = 180

type Tween = Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets' | 'onComplete' | 'onStop'>

/** Combat and item effects of the 3D view. `clear` must run before the world is emptied. */
export class Fx3D {
  private pending = new Pending()
  private flashes = new Map<Phaser.GameObjects.Billboard3D, View3D>() // white silhouette -> who it covers
  private selection?: Phaser.GameObjects.Mesh3D

  constructor(private scene: Phaser.Scene, private world: Phaser.GameObjects.World3D, private remove: (v: View3D) => void) {
    if (scene.textures.exists(SELECT_KEY)) return
    const tex = scene.textures.createCanvas(SELECT_KEY, TILE, TILE)!
    tex.getContext().strokeStyle = '#ffffff'
    tex.getContext().strokeRect(0.5, 0.5, TILE - 1, TILE - 1)
    tex.refresh()
  }

  /** Stops every effect, settles its promise and forgets the selection. */
  clear(): void {
    this.pending.cancelAll()
    this.selection = undefined
  }

  tween(targets: object, config: Tween): Promise<void> {
    return this.pending.run((done) => {
      const tween = this.scene.tweens.add({ ...config, targets, onComplete: done })
      return () => tween.stop()
    })
  }

  /** Covers the sprite with its silhouette, tinted a translucent red, for a moment. */
  flash(v: View3D): Promise<void> {
    const white = this.world.addBillboard(0, 0, 0, this.silhouette(v.body.texture), v.body.frame.name).setLighting(false)
      .setTint(HIT_FLASH.color).setTransparent().setAlpha(HIT_FLASH.alpha)
    this.flashes.set(white, v)
    this.follow(white, v)
    const end = () => { this.flashes.delete(white); white.destroy() }
    return this.pending.run((done) => {
      const timer = this.scene.time.delayedCall(HIT_FLASH.ms, () => { end(); done() })
      return () => { timer.remove(); end() }
    })
  }

  /** Every frame, after the tweens and animations: silhouettes keep matching their sprite. */
  update(): void {
    for (const [white, v] of this.flashes) if (v.body.world) this.follow(white, v)
  }

  /** Rising label over a point of the floor. */
  floatText(at: { x: number; z: number }, text: string, color: string, big = false, ms = FLOAT_MS, scale?: number): void {
    const px = scale ?? computeZoom(this.scene.scale.width)
    const p = this.world.camera.project(at.x, STRETCH, at.z)
    const x = this.world.x + p.x
    const y = this.world.y + p.y
    const label = this.scene.add
      .text(x, y, text, { fontFamily: PIXEL_FONT, fontSize: `${(big ? 14 : 10) * px}px`, color, stroke: '#000000', strokeThickness: 2 * px })
      .setOrigin(0.5, 1).setDepth(3)
    void this.tween(label, { y: y - FLOAT_RISE * px, alpha: 0, duration: ms, ease: 'Quad.easeOut' }).then(() => label.destroy())
  }

  /** Plays `monsters/<image>_death` when it exists, fades the view out and removes it. */
  async death(v: View3D, image: string): Promise<void> {
    const anim = `monsters/${image}_death`
    if (this.scene.anims.exists(anim)) {
      await this.pending.run((done) => {
        const events = v.body as unknown as Phaser.Events.EventEmitter // it is one, but the types leave it out
        events.once(Phaser.Animations.Events.ANIMATION_COMPLETE, done)
        v.body.play(anim)
        return () => events.off(Phaser.Animations.Events.ANIMATION_COMPLETE, done)
      })
    }
    await this.fadeAway(v, DEATH_FADE_MS)
  }

  /** Fades the view out and removes it. */
  async fadeAway(v: View3D, duration: number): Promise<void> {
    if (!v.body.world) return // the dungeon was rebuilt meanwhile
    v.body.setTransparent()
    const fade = { alpha: 1 }
    await this.tween(fade, { alpha: 0, duration, onUpdate: () => { v.body.setAlpha(fade.alpha); v.shadow.setAlpha(fade.alpha) } })
    this.remove(v)
  }

  /** Grows a dropped item from nothing. */
  pop(v: View3D): Promise<void> {
    const grow = { scale: 0 }
    const apply = () => { if (v.body.world) v.body.setScale(grow.scale, STRETCH * grow.scale, 1) }
    apply()
    return this.tween(grow, { scale: 1, duration: POP_MS, ease: 'Back.easeOut', onUpdate: apply })
  }

  /** Shakes a prop from side to side. */
  rattle(parts: Phaser.GameObjects.Mesh3D[]): void {
    if (!parts.length) return
    const { x } = parts[0]
    const offset = { x: -RATTLE.px / TILE }
    const apply = (dx: number) => { for (const part of parts) if (part.world) part.x = x + dx }
    void this.tween(offset, { x: RATTLE.px / TILE, duration: RATTLE.ms, yoyo: true, repeat: RATTLE.times - 1, onUpdate: () => apply(offset.x) }).then(() => apply(0))
  }

  /** Outline around a cell; `pos = null` hides it. */
  select(pos: Pos | null, color: number): void {
    if (!pos) { this.selection?.setVisible(false); return }
    this.selection ??= this.world.addPlane(0, SELECT_Y, 0, 1, 1, SELECT_KEY).setLighting(false).setTransparent()
    this.selection.setPosition(pos.c, SELECT_Y, pos.r).setTint(color).setVisible(true)
  }

  private follow(white: Phaser.GameObjects.Billboard3D, { body }: View3D): void {
    // A hair closer along the line of sight: in front of the sprite, at the same place on screen.
    const cam = this.world.camera
    const [dx, dy, dz] = [cam.x - body.x, cam.y - body.y, cam.z - body.z]
    const step = 0.03 / (Math.hypot(dx, dy, dz) || 1)
    // The sheet too: a killing blow switches the sprite to its death animation mid-flash.
    white.setTexture(this.silhouette(body.texture), body.frame.name).setSizeToFrame(body.unitsPerPixel).setScale(1, STRETCH, 1)
      .setPosition(body.x + dx * step, body.y + dy * step, body.z + dz * step).setVisible(body.visible)
  }

  /** A copy of a spritesheet with every opaque pixel white and the same frames. */
  private silhouette(source: Phaser.Textures.Texture): string {
    const name = `world3d:white:${source.key}`
    if (this.scene.textures.exists(name)) return name
    const image = source.getSourceImage() as HTMLImageElement
    const tex = this.scene.textures.createCanvas(name, image.width, image.height)!
    const ctx = tex.getContext()
    ctx.drawImage(image, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, image.width, image.height)
    for (const f of source.getFrameNames()) {
      const { cutX, cutY, cutWidth, cutHeight } = source.get(f)
      tex.add(f, 0, cutX, cutY, cutWidth, cutHeight)
    }
    tex.refresh()
    return name
  }
}
