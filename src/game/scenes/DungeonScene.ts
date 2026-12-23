import * as Phaser from 'phaser'
import type { Bus } from '../../bridge/bus'
import type { Controller } from '../../bridge/controller'
import { selectedPos } from '../../core/rules/movement'
import type { Dir, Dungeon, GameEvent, Pos } from '../../core/types'
import { monsters } from '../../data'
import { AnimGate } from '../render/anim-gate'
import { EntityLayer, foot } from '../render/entity-layer'
import {
  bump, clearFx, COLORS, critShake, DAMAGE_FLOAT_MS, damageText, deathAnim, drawSelection, fadeAway, floatText, foundText,
  hitFlash, levelUpFlash, pop, rattle, tweenMove,
} from '../render/fx'
import { dirTo, MOVE_MS } from '../render/hero-pose'
import { MapLayer } from '../render/map-layer'
import { DEPTH } from '../render/relief'
import { Stars2D } from '../render/stars-2d'
import { computeZoom, TILE } from '../zoom'

export interface DungeonSceneData { controller: Controller; bus: Bus }

type Ev<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>

const DUNGEON_FADE_MS = 200
const cellTop = (p: Pos) => ({ x: p.c * TILE + TILE / 2, y: p.r * TILE })

/**
 * Renders the current dungeon from the controller's state and animates bus events.
 * Blocking animations (move, bump, hit flash, dungeon fade) keep the input queue busy via `AnimGate`.
 */
export class DungeonScene extends Phaser.Scene {
  private controller!: Controller
  private bus!: Bus
  private stars!: Stars2D
  private map!: MapLayer
  private entities!: EntityLayer
  private gate!: AnimGate
  private selection!: Phaser.GameObjects.Graphics
  private builtDungeon?: Dungeon
  private fadeRelease?: () => void

  constructor() { super('dungeon') }

  init(data: DungeonSceneData) {
    this.controller = data.controller
    this.bus = data.bus
  }

  create() {
    this.gate = new AnimGate((b) => this.controller.setAnimating(b))
    this.stars = new Stars2D(this)
    this.map = new MapLayer(this)
    this.entities = new EntityLayer(this)
    this.selection = this.add.graphics().setDepth(DEPTH.select)
    this.cameras.main.setZoom(computeZoom(this.scale.width)) // before building: labels are drawn at this zoom
    this.rebuild()

    const refresh = () => this.refresh()
    const bus = this.bus
    const offs = [
      bus.on('dungeonEntered', () => this.onDungeonEntered()),
      bus.on('moved', (e) => this.onMoved(e)),
      bus.on('bumped', (e) => this.onBumped(e.dir)),
      bus.on('selected', () => this.updateSelection()),
      bus.on('damageDealt', (e) => this.onDamageDealt(e)),
      bus.on('playerDamaged', (e) => this.onPlayerDamaged(e)),
      bus.on('healed', (e) => this.onHealed(e)),
      bus.on('gameOver', () => this.entities.heroPose.die()),
      bus.on('monsterDied', (e) => this.onMonsterDied(e.monsterId)),
      bus.on('npcRemoved', (e) => this.onNpcRemoved(e.npcId)),
      bus.on('itemDropped', (e) => this.onItemDropped(e)),
      bus.on('propSearched', (e) => this.onPropSearched(e)),
      bus.on('levelUp', () => void levelUpFlash(this)),
      ...(['stateChanged', 'fogChanged', 'itemPicked'] as const).map((t) => bus.on(t, refresh)),
    ]

    const onResize = (size: Phaser.Structs.Size) => {
      const zoom = computeZoom(size.width)
      if (zoom === this.cameras.main.zoom) return
      this.cameras.main.setZoom(zoom)
      this.entities.setTextResolution(zoom)
    }
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize)
      for (const off of offs) off()
      this.gate.reset() // never leave the input queue stuck busy
    })
  }

  update() {
    this.stars.update()
  }

  private rebuild() {
    const s = this.controller.getState()
    this.builtDungeon = s.dungeon
    clearFx(this)
    this.map.build(s.dungeon)
    this.entities.build(s)
    this.map.updateFog(s)
    this.updateSelection()
    // Hero stands on the bottom edge of its tile; offset so the camera centres on the tile.
    // Lerp 1: the camera tracks the hero every frame, including during the move tween.
    this.cameras.main.startFollow(this.entities.hero, true, 1, 1, 0, TILE / 2)
    this.stars.reset()
  }

  private refresh() {
    const s = this.controller.getState()
    if (s.dungeon !== this.builtDungeon) return // wait for dungeonEntered to rebuild
    this.map.updateFog(s)
    this.entities.sync(s)
    this.updateSelection()
  }

  /** Runs a blocking hero tween; the hero keeps its tweened position until it settles. */
  private animateHero(run: (hero: Phaser.GameObjects.Sprite) => Promise<void>, onEnd?: () => void) {
    const hero = this.entities.hero
    this.entities.heroLocked = true
    void this.gate.hold(run(hero).then(() => {
      if (hero !== this.entities.hero) return // rebuilt meanwhile (portal)
      this.entities.heroLocked = false
      onEnd?.()
      this.refresh()
    }))
  }

  private onMoved(e: Ev<'moved'>) {
    this.entities.heroPose.step(dirTo(e.from, e.to))
    this.animateHero((hero) => tweenMove(this, hero, foot(e.to), MOVE_MS), () => this.entities.heroPose.idle())
  }

  private onBumped(dir: Dir) {
    this.entities.heroPose.face(dir)
    this.animateHero((hero) => bump(this, hero, dir))
  }

  private onDungeonEntered() {
    this.fadeRelease?.()
    const release = this.gate.acquire()
    this.fadeRelease = () => { this.fadeRelease = undefined; release() }
    for (const t of this.tweens.getTweensOf(this.entities.hero)) t.stop()
    this.rebuild()
    const cam = this.cameras.main
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => this.fadeRelease?.())
    cam.fadeIn(DUNGEON_FADE_MS)
  }

  private onDamageDealt(e: Ev<'damageDealt'>) {
    const view = this.entities.monster(e.monsterId)
    const m = this.controller.getState().dungeon.monsters.find((x) => x.id === e.monsterId)
    if (view) void this.gate.hold(hitFlash(view.sprite))
    if (m) void floatText(this, cellTop(m.pos), damageText(e.amount, e.critical), { color: COLORS.damage, big: e.critical, ms: DAMAGE_FLOAT_MS })
    if (e.critical || e.skill) void critShake(this)
    if (m) this.attackTowards(dirTo(this.controller.getState().player.pos, m.pos), e.skill)
  }

  /** Swings the weapon, lunging on skills only: the camera follows the hero, so a lunge jolts the view. */
  private attackTowards(dir: Dir, skill?: string) {
    if (this.entities.heroPose.attack(dir, skill) && skill) this.animateHero((hero) => bump(this, hero, dir))
  }

  private onHealed(e: Ev<'healed'>) {
    void floatText(this, this.heroTop(), `+${e.amount}`, { color: COLORS.heal })
    if (e.skill) this.entities.heroPose.cast(e.skill)
  }

  private onPlayerDamaged({ amount, monsterId }: Ev<'playerDamaged'>) {
    const s = this.controller.getState()
    const m = s.dungeon.monsters.find((x) => x.id === monsterId)
    if (m) this.entities.monster(m.id)?.pose.attack(dirTo(m.pos, s.player.pos))
    void hitFlash(this.entities.hero)
    void floatText(this, this.heroTop(), damageText(amount, false), { color: COLORS.damage, ms: DAMAGE_FLOAT_MS })
  }

  private onMonsterDied(id: string) {
    const view = this.entities.detachMonster(id)
    const m = this.controller.getState().dungeon.monsters.find((x) => x.id === id)
    if (view && m) void deathAnim(view.root, view.sprite, monsters[m.kind].image)
    else view?.root.destroy()
    this.refresh()
  }

  private onNpcRemoved(id: string) {
    const view = this.entities.detachNpc(id)
    if (view) void fadeAway(this, view.sprite, view.shadow)
    this.refresh()
  }

  private onItemDropped(e: Ev<'itemDropped'>) {
    this.refresh()
    const img = this.entities.item(e.pos, e.itemId)
    if (img) void pop(this, img)
  }

  private onPropSearched(e: Ev<'propSearched'>) {
    const prop = this.map.prop(e.pos)
    if (prop) void rattle(this, prop)
    const { text, color } = foundText(e)
    void floatText(this, cellTop(e.pos), text, { color })
  }

  private heroTop() {
    const h = this.entities.hero
    return { x: h.x, y: h.y - TILE }
  }

  private updateSelection() {
    const s = this.controller.getState()
    const sel = s.selection
    const pos = selectedPos(s)
    if (pos) this.entities.heroPose.face(dirTo(s.player.pos, pos))
    drawSelection(this.selection, pos, sel?.kind === 'monster' ? COLORS.selectMonster : COLORS.selectNpc)
  }
}
