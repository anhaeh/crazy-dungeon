import * as Phaser from 'phaser'
import { monsterMaxHealth } from '../../core/rules/combat'
import { key } from '../../core/types'
import type { GameState, MonsterState, Pos, NpcType } from '../../core/types'
import { monsters } from '../../data'
import { itemKey, PIXEL_FONT } from '../scenes/BootScene'
import { TILE } from '../zoom'
import { Chest2D } from './chest-2d'
import { FADING_NPCS } from './fx'
import { createHeroPose, dirTo } from './hero-pose'
import type { HeroPose } from './hero-pose'
import { MonsterPose } from './monster-pose'
import { DEPTH, isFogged, rowDepth } from './relief'

const LEVEL_COLOR = '#bfa561'
const LEVEL_BG = '#000000eb'
const HP_HEIGHT = 2
const HP_COLOR = 0x960000
const HP_BG = 0x000000

/** Bottom-centre of a cell: sprites stand on the floor of their tile. */
export const foot = (p: Pos) => ({ x: p.c * TILE + TILE / 2, y: (p.r + 1) * TILE })
const depthFor = (p: Pos) => rowDepth(p.r)

/** Soft oval that grounds a character; centred just above its feet. */
const SHADOW = { w: 14, h: 5, lift: 1.5, alpha: 0.4 } as const

/** Sprites up to a tile keep their native size; larger ones shrink to fit the tile, like the old `object-fit: contain`. */
function fitToTile<T extends Phaser.GameObjects.Sprite | Phaser.GameObjects.Image>(o: T): T {
  const big = Math.max(o.frame.width, o.frame.height)
  if (big > TILE) o.setScale(TILE / big)
  return o
}

export interface MonsterView { root: Phaser.GameObjects.Container; sprite: Phaser.GameObjects.Sprite; hpFill: Phaser.GameObjects.Rectangle; hpBg: Phaser.GameObjects.Rectangle; level: Phaser.GameObjects.Text; pose: MonsterPose }

/** One sprite per hero, monster, NPC and floor item, kept in sync with the state. */
export class EntityLayer {
  hero!: Phaser.GameObjects.Sprite
  heroPose!: HeroPose
  private heroShadow?: Phaser.GameObjects.Ellipse
  /** While true (hero tween running) `sync` leaves the hero's position to the tween. */
  heroLocked = false
  private monsters = new Map<string, MonsterView>()
  private npcs = new Map<string, { sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Ellipse }>()
  private chests = new Map<string, Chest2D>()
  /** NPCs fading away; no longer synced with the state. */
  private leaving = new Set<Phaser.GameObjects.Sprite | Phaser.GameObjects.Ellipse>()
  private items = new Map<string, Phaser.GameObjects.Image>() // `${cellKey}:${itemId}`
  /** Dead monsters still playing their death animation; no longer synced with the state. */
  private dying = new Set<Phaser.GameObjects.Container>()

  constructor(private scene: Phaser.Scene) {
    // After tweens have run, so the shadow never lags behind a walking hero.
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.postUpdate, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.postUpdate, this))
  }

  private postUpdate(): void {
    for (const chest of this.chests.values()) chest.update(this.scene.time.now)
    if (this.hero) this.heroShadow?.setPosition(this.hero.x, this.hero.y - SHADOW.lift)
  }

  private shadow(x: number, footY: number): Phaser.GameObjects.Ellipse {
    return this.scene.add.ellipse(x, footY - SHADOW.lift, SHADOW.w, SHADOW.h, 0x000000, SHADOW.alpha).setDepth(DEPTH.shadow)
  }

  /** Discards all entity objects and recreates them for the current dungeon. */
  build(s: GameState): void {
    this.clear()
    this.heroLocked = false
    const heroKey = `heroes/${s.player.classId}`
    this.hero = fitToTile(this.scene.add.sprite(0, 0, heroKey).setOrigin(0.5, 1))
    this.hero.play(heroKey)
    this.heroPose = createHeroPose(this.scene.anims, this.hero, heroKey)
    this.heroShadow = this.shadow(0, 0)
    this.sync(s)
  }

  sync(s: GameState): void {
    const d = s.dungeon
    const hp = foot(s.player.pos)
    if (!this.heroLocked) this.hero.setPosition(hp.x, hp.y)
    this.hero.setDepth(depthFor(s.player.pos) + 0.0005)

    const liveMonsterCells = new Set<string>()
    const seenMonsters = new Set<string>()
    for (const m of d.monsters) {
      if (!m.alive) continue
      seenMonsters.add(m.id)
      liveMonsterCells.add(key(m.pos))
      const view = this.monsters.get(m.id) ?? this.createMonster(m)
      this.monsters.set(m.id, view)
      this.updateMonster(view, m, !isFogged(s, m.pos))
      view.pose.face(dirTo(m.pos, s.player.pos))
    }
    this.prune(this.monsters, seenMonsters, (v) => v.root.destroy())

    const seenNpcs = new Set<string>()
    for (const n of d.npcs) {
      seenNpcs.add(n.id)
      if (n.type === 'chest') {
        let chest = this.chests.get(n.id)
        if (!chest) this.chests.set(n.id, chest = new Chest2D(this.scene, n.pos))
        chest.setVisible(!isFogged(s, n.pos))
        continue
      }
      const f = foot(n.pos)
      let view = this.npcs.get(n.id)
      if (!view) {
        const k = `npcs/${n.type}`
        const sprite = fitToTile(this.scene.add.sprite(0, 0, k).setOrigin(0.5, 1))
        sprite.play(k)
        view = { sprite, shadow: this.shadow(f.x, f.y) }
        this.npcs.set(n.id, view)
      }
      const visible = !isFogged(s, n.pos)
      view.sprite.setPosition(f.x, f.y).setDepth(depthFor(n.pos)).setVisible(visible)
      view.shadow.setVisible(visible)
    }
    this.prune(this.npcs, seenNpcs, (v) => { v.sprite.destroy(); v.shadow.destroy() })
    this.prune(this.chests, seenNpcs, (chest) => chest.destroy())

    const seenItems = new Set<string>()
    for (const [cell, itemId] of Object.entries(d.items)) {
      const id = `${cell}:${itemId}`
      seenItems.add(id)
      const [r, c] = cell.split('_').map(Number)
      const pos = { r, c }
      let img = this.items.get(id)
      if (!img) {
        const f = foot(pos)
        img = fitToTile(this.scene.add.image(f.x, f.y, itemKey(itemId)).setOrigin(0.5, 1).setDepth(depthFor(pos) - 0.0001))
        this.items.set(id, img)
      }
      img.setVisible(!isFogged(s, pos) && !liveMonsterCells.has(cell))
    }
    this.prune(this.items, seenItems, (i) => i.destroy())
  }

  private createMonster(m: MonsterState): MonsterView {
    const k = `monsters/${monsters[m.kind].image}`
    const sprite = fitToTile(this.scene.add.sprite(TILE / 2, TILE, k).setOrigin(0.5, 1))
    sprite.play(k)
    const hpBg = this.scene.add.rectangle(0, TILE - HP_HEIGHT, TILE, HP_HEIGHT, HP_BG, 0.8).setOrigin(0)
    const hpFill = this.scene.add.rectangle(0, TILE - HP_HEIGHT, TILE, HP_HEIGHT, HP_COLOR).setOrigin(0)
    const level = this.scene.add
      .text(-2, 0, String(m.level), { fontFamily: PIXEL_FONT, fontSize: '8px', color: LEVEL_COLOR, backgroundColor: LEVEL_BG, padding: { x: 1, y: 0 }, resolution: this.scene.cameras.main.zoom })
      .setOrigin(0)
    const root = this.scene.add.container(0, 0, [this.shadow(TILE / 2, TILE), sprite, hpBg, hpFill, level])
    return { root, sprite, hpFill, hpBg, level, pose: new MonsterPose(this.scene.anims, sprite, k) }
  }

  /** Redraws the level labels at the camera's zoom, so they aren't scaled up. */
  setTextResolution(zoom: number): void {
    for (const v of this.monsters.values()) v.level.setResolution(zoom)
  }

  monster(id: string): MonsterView | undefined {
    return this.monsters.get(id)
  }

  /** Stops syncing a dead monster so its death animation can finish; it's destroyed by the caller or on rebuild. */
  detachMonster(id: string): MonsterView | undefined {
    const v = this.monsters.get(id)
    if (!v) return undefined
    this.monsters.delete(id)
    this.dying.add(v.root)
    v.root.once(Phaser.GameObjects.Events.DESTROY, () => this.dying.delete(v.root))
    return v
  }

  /** Stops syncing an NPC that fades when it leaves; the caller fades and destroys it. */
  detachNpc(id: string): { sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Ellipse } | undefined {
    const v = this.npcs.get(id)
    if (!v || !FADING_NPCS.has(v.sprite.texture.key.replace('npcs/', '') as NpcType)) return undefined
    this.npcs.delete(id)
    for (const o of [v.sprite, v.shadow]) {
      this.leaving.add(o)
      o.once(Phaser.GameObjects.Events.DESTROY, () => this.leaving.delete(o))
    }
    return v
  }

  item(pos: Pos, itemId: string): Phaser.GameObjects.Image | undefined {
    return this.items.get(`${key(pos)}:${itemId}`)
  }

  private updateMonster(v: MonsterView, m: MonsterState, visible: boolean): void {
    v.root.setPosition(m.pos.c * TILE, m.pos.r * TILE).setDepth(depthFor(m.pos)).setVisible(visible)
    const max = monsterMaxHealth(m)
    const hurt = m.damage > 0
    v.hpBg.setVisible(hurt)
    v.hpFill.setVisible(hurt).setSize(Math.round(TILE * Math.max(0, max - m.damage) / max), HP_HEIGHT)
  }

  private prune<T>(map: Map<string, T>, keep: Set<string>, destroy: (v: T) => void): void {
    for (const [id, v] of map) if (!keep.has(id)) { destroy(v); map.delete(id) }
  }

  private clear(): void {
    this.hero?.destroy()
    this.heroShadow?.destroy()
    for (const v of this.monsters.values()) v.root.destroy()
    for (const v of this.npcs.values()) { v.sprite.destroy(); v.shadow.destroy() }
    for (const chest of this.chests.values()) chest.destroy()
    for (const i of this.items.values()) i.destroy()
    for (const root of [...this.dying]) { this.scene.tweens.killTweensOf(root); root.destroy() }
    for (const o of [...this.leaving]) { this.scene.tweens.killTweensOf(o); o.destroy() }
    this.monsters.clear(); this.npcs.clear(); this.chests.clear(); this.items.clear()
  }
}
