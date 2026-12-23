import * as Phaser from 'phaser'
import type { Dir, NpcType, Pos } from '../../core/types'
import { items } from '../../data'
import { PIXEL_FONT } from '../scenes/BootScene'
import { TILE } from '../zoom'
import { MOVE_MS } from './hero-pose'
import { DEPTH } from './relief'

const MOVE_EASE = 'Quad.easeOut'
const BUMP_PX = 3
const BUMP_MS = 60 // there and back (yoyo)
/** Translucent blood red over whoever takes a hit. */
export const HIT_FLASH = { color: 0xb00000, alpha: 0.75, ms: 80 } as const
const FLOAT_RISE = 12
/** Floating numbers: heals, and the longer-lived damage of an attack. */
export const FLOAT_MS = 1000
export const DAMAGE_FLOAT_MS = 1000
const SHAKE_MS = 120
const SHAKE_INTENSITY = 0.004
const VIBRATE_MS = 30
const DEATH_FADE_MS = 300
const LEVEL_UP_MS = 300
const POP_MS = 180
/** Rattle of a prop while it is searched: px to each side, and there and back `times`. */
export const RATTLE = { px: 1, ms: 45, times: 3 } as const

export const FX_DEPTH = DEPTH.entity + 2 // above every entity row
const FX_NAME = 'fx'

/** NPCs that fade away when they leave, instead of just vanishing. */
export const FADING_NPCS: ReadonlySet<NpcType> = new Set(['necromancer', 'zombie'])
export const NPC_FADE_MS = 600

export const COLORS = { damage: '#ff3b3b', heal: '#4cd964', gold: '#ffd35a', item: '#ffffff', nothing: '#a9a29a', selectMonster: 0x990000, selectNpc: 0xbfa561 } as const

const DIR_DELTA: Record<Dir, { x: number; y: number }> = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
}

type Positioned = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform

/** Plays a tween on one object; resolves when it completes, is stopped, or the object is destroyed. */
function play(scene: Phaser.Scene, target: Phaser.GameObjects.GameObject, config: Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets'>): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      target.off(Phaser.GameObjects.Events.DESTROY, done)
      resolve()
    }
    target.once(Phaser.GameObjects.Events.DESTROY, done)
    scene.tweens.add({ ...config, targets: target, onComplete: done, onStop: done })
  })
}

const wait = (scene: Phaser.Scene, ms: number) => new Promise<void>((r) => scene.time.delayedCall(ms, r))

/** Slides `sprite` to world point `to`; the camera follows the sprite, so it moves with it. */
export function tweenMove(scene: Phaser.Scene, sprite: Positioned, to: { x: number; y: number }, ms = MOVE_MS): Promise<void> {
  return play(scene, sprite, { x: to.x, y: to.y, duration: Math.min(ms, 200), ease: MOVE_EASE })
}

/** Nudges `sprite` a few px towards `dir` and back, for walking into a wall. */
export function bump(scene: Phaser.Scene, sprite: Positioned, dir: Dir): Promise<void> {
  const d = DIR_DELTA[dir]
  return play(scene, sprite, {
    x: sprite.x + d.x * BUMP_PX, y: sprite.y + d.y * BUMP_PX,
    duration: BUMP_MS / 2, yoyo: true, ease: 'Sine.easeOut',
  })
}

/** Rising, fading label (damage / heal numbers) above a world point. */
export function floatText(scene: Phaser.Scene, worldPos: { x: number; y: number }, text: string, opts: { color: string; big?: boolean; ms?: number }): Promise<void> {
  const t = scene.add
    .text(worldPos.x, worldPos.y, text, {
      fontFamily: PIXEL_FONT, fontSize: opts.big ? '14px' : '10px', color: opts.color,
      stroke: '#000000', strokeThickness: 2,
      // Render at screen resolution so the zoomed-in label stays sharp.
      resolution: scene.cameras.main.zoom * (window.devicePixelRatio || 1),
    })
    .setOrigin(0.5, 1)
    .setDepth(FX_DEPTH)
    .setName(FX_NAME)
  return play(scene, t, { y: worldPos.y - FLOAT_RISE, alpha: 0, duration: opts.ms ?? FLOAT_MS, ease: 'Quad.easeOut' })
    .then(() => t.destroy())
}

/** `-N`, or `-N CRIT` for a critical hit. */
export const damageText = (amount: number, critical: boolean) => `-${amount}${critical ? ' CRIT' : ''}`

/** Label over a searched prop, with what it had. */
export function foundText({ itemId, gold }: { itemId?: string; gold?: number }): { text: string; color: string } {
  if (itemId) return { text: items[itemId].name, color: COLORS.item }
  return gold ? { text: `+${gold}`, color: COLORS.gold } : { text: 'Empty', color: COLORS.nothing }
}

/** Shakes a prop from side to side. */
export function rattle(scene: Phaser.Scene, obj: Positioned): Promise<void> {
  const { x } = obj
  return play(scene, obj, { x: { from: x - RATTLE.px, to: x + RATTLE.px }, duration: RATTLE.ms, yoyo: true, repeat: RATTLE.times - 1 })
    .then(() => { if (obj.scene) obj.setX(x) })
}

/** Covers the sprite with its red silhouette for a moment (a tint alone can't be translucent). */
export function hitFlash(sprite: Phaser.GameObjects.Sprite): Promise<void> {
  const { scene, parentContainer } = sprite
  const cover = scene.add.sprite(0, 0, sprite.texture.key)
    .setTint(HIT_FLASH.color).setTintMode(Phaser.TintModes.FILL).setAlpha(HIT_FLASH.alpha).setName(FX_NAME)
  parentContainer?.addAt(cover, parentContainer.getIndex(sprite) + 1)
  // After the frame's tweens and animations, so it matches a sprite that moves, attacks or dies meanwhile.
  const follow = () => {
    if (!sprite.scene) return
    cover.setTexture(sprite.texture.key, sprite.frame.name).setOrigin(sprite.originX, sprite.originY)
      .setPosition(sprite.x, sprite.y).setScale(sprite.scaleX, sprite.scaleY)
      .setDepth(sprite.depth + 0.0001).setVisible(sprite.visible)
  }
  follow()
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, follow)
  cover.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, follow))
  return wait(scene, HIT_FLASH.ms).then(() => cover.destroy())
}

export function critShake(scene: Phaser.Scene): Promise<void> {
  scene.cameras.main.shake(SHAKE_MS, SHAKE_INTENSITY)
  navigator.vibrate?.(VIBRATE_MS)
  return wait(scene, SHAKE_MS)
}

/** Fades an NPC and its shadow out and destroys them. */
export async function fadeAway(scene: Phaser.Scene, sprite: Phaser.GameObjects.Sprite, shadow: Phaser.GameObjects.Ellipse): Promise<void> {
  await Promise.all([sprite, shadow].map((o) => play(scene, o, { alpha: 0, duration: NPC_FADE_MS })))
  sprite.destroy()
  shadow.destroy()
}

/** Plays `monsters/<image>_death` (when it exists) on `sprite`, fades `root` out and destroys it. */
export function deathAnim(root: Phaser.GameObjects.Container, sprite: Phaser.GameObjects.Sprite, image: string): Promise<void> {
  const scene = root.scene
  for (const child of root.list) if (child !== sprite) (child as Phaser.GameObjects.Components.Visible & Phaser.GameObjects.GameObject).setVisible(false)
  const key = `monsters/${image}_death`
  const played = scene.anims.exists(key)
    ? new Promise<void>((r) => { sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => r()); sprite.play(key) })
    : Promise.resolve()
  return played
    .then(() => (root.scene ? play(scene, root, { alpha: 0, duration: DEATH_FADE_MS }) : undefined))
    .then(() => root.destroy())
}

/** Brief gold-white flash of the whole view. */
export function levelUpFlash(scene: Phaser.Scene): Promise<void> {
  scene.cameras.main.flash(LEVEL_UP_MS, 255, 236, 170)
  return wait(scene, LEVEL_UP_MS)
}

/** Grows an object from nothing to its current scale (dropped items). */
export function pop(scene: Phaser.Scene, obj: Positioned): Promise<void> {
  const sx = obj.scaleX
  const sy = obj.scaleY
  obj.setScale(0)
  return play(scene, obj, { scaleX: sx, scaleY: sy, duration: POP_MS, ease: 'Back.easeOut' })
}

/** 1-world-px outline around a cell; `pos = null` clears it. */
export function drawSelection(g: Phaser.GameObjects.Graphics, pos: Pos | null, color: number): void {
  g.clear()
  if (!pos) return
  g.lineStyle(1, color, 1).strokeRect(pos.c * TILE + 0.5, pos.r * TILE + 0.5, TILE - 1, TILE - 1)
}

/** Destroys every floating label (used when the dungeon is rebuilt). */
export function clearFx(scene: Phaser.Scene): void {
  for (const o of scene.children.getAll('name', FX_NAME)) {
    scene.tweens.killTweensOf(o)
    o.destroy()
  }
}
