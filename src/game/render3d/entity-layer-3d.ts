import * as Phaser from 'phaser'
import { monsterMaxHealth } from '../../core/rules/combat'
import { key } from '../../core/types'
import type { GameState, MonsterState, Pos } from '../../core/types'
import { monsters } from '../../data'
import { createHeroPose } from '../render/hero-pose'
import type { HeroPose } from '../render/hero-pose'
import { isFogged } from '../render/relief'
import { itemKey, PIXEL_FONT } from '../scenes/BootScene'
import { computeZoom, TILE } from '../zoom'
import { STRETCH } from './geometry'

const BLOB_KEY = 'world3d:blob'
const BLOB_Y = 0.02
const LEVEL_PX = 8
const BAR_PX = 2
/** Items and dying monsters stand a hair further back, so whoever shares their cell covers them. */
const BEHIND = -0.02
/** The hero stands a hair forward, so a weapon swung over a neighbour in the same row is drawn on top. */
export const HERO_DZ = 0.01
const BAR_Z = 0.35 // the health bar lies in front of the feet

export interface View3D {
  body: Phaser.GameObjects.Billboard3D
  shadow: Phaser.GameObjects.Mesh3D
  level?: Phaser.GameObjects.Text
  monster?: MonsterState
}

/** Upright sprites with a blob shadow for the hero, monsters, NPCs and floor items, plus their 2D labels. */
export class EntityLayer3D {
  hero!: View3D
  heroPose!: HeroPose
  /** While true (hero tween running) `sync` leaves the hero's position to the tween. */
  heroLocked = false
  private monsters = new Map<string, View3D>()
  private npcs = new Map<string, View3D>()
  private items = new Map<string, View3D>() // `${cellKey}:${itemId}`
  private bars: Phaser.GameObjects.Graphics

  constructor(private scene: Phaser.Scene, private world: Phaser.GameObjects.World3D) {
    this.bars = scene.add.graphics().setDepth(1)
    if (scene.textures.exists(BLOB_KEY)) return
    const blob = scene.textures.createCanvas(BLOB_KEY, 16, 16)!
    const ctx = blob.getContext()
    ctx.fillStyle = 'rgba(0,0,0,0.45)'
    ctx.arc(8, 8, 8, 0, Math.PI * 2)
    ctx.fill()
    blob.refresh()
  }

  /** Expects an empty world: the scene clears it, as it also holds the map. */
  build(s: GameState): void {
    for (const v of this.monsters.values()) v.level?.destroy()
    for (const m of [this.monsters, this.npcs, this.items]) m.clear()
    this.heroLocked = false
    const heroKey = `heroes/${s.player.classId}`
    this.hero = this.create(heroKey)
    const body = this.hero.body as Phaser.GameObjects.Billboard3D & Phaser.Events.EventEmitter // it is one, but the types leave it out
    this.heroPose = createHeroPose(this.scene.anims, body, heroKey)
    this.sync(s)
  }

  sync(s: GameState): void {
    const d = s.dungeon
    const visible = (p: Pos) => !isFogged(s, p)
    if (!this.heroLocked) this.place(this.hero, s.player.pos, true, HERO_DZ)

    const seenMonsters = new Set<string>()
    const monsterCells = new Set<string>()
    for (const m of d.monsters) {
      if (!m.alive) continue
      seenMonsters.add(m.id)
      monsterCells.add(key(m.pos))
      let v = this.monsters.get(m.id)
      if (!v) this.monsters.set(m.id, v = this.createMonster(m))
      this.place(v, m.pos, visible(m.pos))
    }
    this.prune(this.monsters, seenMonsters)

    const seenNpcs = new Set<string>()
    for (const n of d.npcs) {
      seenNpcs.add(n.id)
      let v = this.npcs.get(n.id)
      if (!v) this.npcs.set(n.id, v = this.create(`npcs/${n.type}`))
      this.place(v, n.pos, visible(n.pos))
    }
    this.prune(this.npcs, seenNpcs)

    const seenItems = new Set<string>()
    for (const [cell, itemId] of Object.entries(d.items)) {
      const id = `${cell}:${itemId}`
      const [r, c] = cell.split('_').map(Number)
      seenItems.add(id)
      let v = this.items.get(id)
      if (!v) this.items.set(id, v = this.create(itemKey(itemId), false))
      this.place(v, { r, c }, visible({ r, c }) && !monsterCells.has(cell), BEHIND)
    }
    this.prune(this.items, seenItems)
  }

  /** Every frame, once the camera has moved: the hero's shadow, the health bars and the level labels. */
  updateOverlay(): void {
    const { body, shadow } = this.hero
    shadow.setPosition(body.x, BLOB_Y, body.z)
    const px = computeZoom(this.scene.scale.width)
    this.bars.clear()
    for (const v of this.monsters.values()) {
      const m = v.monster!
      const level = v.level!.setVisible(v.body.visible)
      if (!v.body.visible) continue
      const foot = this.world.camera.project(v.body.x, 0, v.body.z + BAR_Z)
      const [w, h, left] = [TILE * px, BAR_PX * px, foot.x - (TILE * px) / 2]
      if (level.style.fontSize !== `${LEVEL_PX * px}px`) level.setFontSize(LEVEL_PX * px)
      level.setPosition(left, foot.y - TILE * px)
      if (m.damage <= 0) continue
      const max = monsterMaxHealth(m)
      this.bars.fillStyle(0x000000, 0.8).fillRect(left, foot.y, w, h)
      this.bars.fillStyle(0x960000).fillRect(left, foot.y, (w * Math.max(0, max - m.damage)) / max, h)
    }
  }

  monster(id: string): View3D | undefined { return this.monsters.get(id) }

  item(pos: Pos, itemId: string): View3D | undefined { return this.items.get(`${key(pos)}:${itemId}`) }

  /** Stops syncing a dead monster so its death animation can finish; the caller removes it. */
  detachMonster(id: string): View3D | undefined {
    const v = this.monsters.get(id)
    this.monsters.delete(id)
    v?.level?.destroy()
    if (v) v.body.z += BEHIND
    return v
  }

  /** Safe to call after a rebuild has already destroyed the view. */
  remove(v: View3D): void {
    v.level?.destroy()
    v.body.destroy()
    v.shadow.destroy()
  }

  private create(texture: string, animated = true): View3D {
    const body = this.world.addBillboard(0, 0, 0, texture)
    // Sprites up to a tile keep their native size; larger ones shrink to fit it.
    const big = Math.max(TILE, body.frame.realWidth, body.frame.realHeight)
    body.setSizeToFrame(1 / big).setScale(1, STRETCH, 1).setLighting(false)
    if (animated) body.play(texture)
    const shadow = this.world.addPlane(0, BLOB_Y, 0, 0.75, 0.45, BLOB_KEY).setLighting(false).setTransparent()
    return { body, shadow }
  }

  private createMonster(m: MonsterState): View3D {
    const level = this.scene.add.text(0, 0, String(m.level), {
      fontFamily: PIXEL_FONT, fontSize: `${LEVEL_PX}px`, color: '#bfa561', backgroundColor: '#000000eb', padding: { x: 3, y: 0 },
    }).setDepth(2)
    return { ...this.create(`monsters/${monsters[m.kind].image}`), level, monster: m }
  }

  private place(v: View3D, { r, c }: Pos, visible: boolean, dz = 0): void {
    v.body.setPosition(c, 0, r + dz).setVisible(visible)
    v.shadow.setPosition(c, BLOB_Y, r).setVisible(visible)
  }

  private prune(map: Map<string, View3D>, keep: Set<string>): void {
    for (const [id, v] of map) if (!keep.has(id)) { this.remove(v); map.delete(id) }
  }
}
