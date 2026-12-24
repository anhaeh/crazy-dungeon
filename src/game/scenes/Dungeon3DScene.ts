import * as Phaser from 'phaser'
import type { Bus } from '../../bridge/bus'
import type { Controller } from '../../bridge/controller'
import { selectedPos } from '../../core/rules/movement'
import type { Dir, Dungeon, GameEvent, Theme } from '../../core/types'
import { monsters } from '../../data'
import { AnimGate } from '../render/anim-gate'
import { COLORS, critShake, DAMAGE_FLOAT_MS, damageText, foundText, levelUpFlash, NPC_FADE_MS } from '../render/fx'
import { dirTo, MOVE_MS } from '../render/hero-pose'
import { EntityLayer3D, HERO_DZ } from '../render3d/entity-layer-3d'
import { Fx3D } from '../render3d/fx-3d'
import { cameraOffset, fogRange, FOV, WALL_H } from '../render3d/geometry'
import { MapLayer3D } from '../render3d/map-layer-3d'
import { Stars3D } from '../render3d/stars-3d'
import type { DungeonSceneData } from './DungeonScene'

type Ev<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>

const DUNGEON_FADE_MS = 200
const BUMP = 0.15 // tiles
const BUMP_MS = 60 // there and back (yoyo)
const LOOK_Y = 0.3 // the camera centres on the hero's waist
const TORCH_Y = WALL_H + 0.6 // stays clear of wall roofs so nearby tops stay lit
/** Lower to 512, or 0 for no shadows, if the view is slow on phones. */
const SHADOW_SIZE = 1024
const SHADOW_TILES = 24
const THEME_LIGHT: Record<Theme, number> = { cave: 0xffc890, crypt: 0xb8c8ff, plateau: 0xfff0c8, inferno: 0xff9060, swamp: 0xc8dca0, village: 0xfff4d6 }
const DELTA: Record<Dir, { x: number; z: number }> = {
  up: { x: 0, z: -1 }, down: { x: 0, z: 1 }, left: { x: -1, z: 0 }, right: { x: 1, z: 0 },
}

/**
 * The dungeon as a 3D diorama (Phaser's World3D): same key, data and blocking animations as the 2D
 * `DungeonScene`, which stays as the fallback without WebGL.
 */
export class Dungeon3DScene extends Phaser.Scene {
  private controller!: Controller
  private bus!: Bus
  private gate!: AnimGate
  private world!: Phaser.GameObjects.World3D
  private torch!: Phaser.GameObjects.Light3D
  private stars!: Stars3D
  private map!: MapLayer3D
  private entities!: EntityLayer3D
  private fx!: Fx3D
  private builtDungeon?: Dungeon
  private fadeRelease?: () => void

  constructor() { super('dungeon') }

  init(data: DungeonSceneData) {
    this.controller = data.controller
    this.bus = data.bus
  }

  create() {
    this.gate = new AnimGate((b) => this.controller.setAnimating(b))
    this.world = this.add.world3D(0, 0).setOrigin(0)
    this.world.setBackgroundColor(0x000000).setAmbientColor(0x8a8a98).setDirectionalLight(0.5, -1, -0.45, 0xffffff, 0.45)
    if (SHADOW_SIZE > 0) this.world.setShadows(SHADOW_TILES, SHADOW_SIZE, 0.6)
    this.torch = this.world.addLight(0, TORCH_Y, 0, 6, 0xffffff, 0.7)
    this.stars = new Stars3D(this, this.world)
    this.map = new MapLayer3D(this, this.world)
    this.entities = new EntityLayer3D(this, this.world)
    this.fx = new Fx3D(this, this.world, (v) => this.entities.remove(v))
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
      this.world.resize(size.width, size.height)
      this.stars.sync(this.controller.getState())
    }
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize)
      for (const off of offs) off()
      this.gate.reset() // never leave the input queue stuck busy
    })
  }

  /** Runs after the frame's tweens: the camera, the torch and the 2D labels follow what moved. */
  update(_time: number, delta: number) {
    const { x, z } = this.entities.hero.body
    const cam = this.world.camera
    const off = cameraOffset(this.world.width, this.world.height)
    const dist = Math.hypot(off.y, off.z)
    cam.setPerspective(FOV, dist * 0.3, dist * 2) // tight range: some layers are only 0.01 apart
    const fog = fogRange(this.world.width, this.world.height)
    this.world.setFog(0x000000, fog.near, fog.far)
    cam.setPosition(x, LOOK_Y + off.y, z + off.z)
    cam.lookAt(x, LOOK_Y, z)
    cam.update() // the labels project through this frame's matrix
    this.torch.setPosition(x, TORCH_Y, z + 0.3)
    this.map.update(delta)
    this.stars.update(delta)
    this.entities.updateOverlay()
    this.fx.update()
  }

  private rebuild() {
    const s = this.controller.getState()
    this.builtDungeon = s.dungeon
    this.fx.clear()
    this.world.removeAll()
    this.torch.color = THEME_LIGHT[s.dungeon.theme]
    this.map.build(s.dungeon)
    this.entities.build(s)
    this.map.updateFog(s)
    this.stars.reset(s)
    this.updateSelection()
  }

  private refresh() {
    const s = this.controller.getState()
    if (s.dungeon !== this.builtDungeon) return // wait for dungeonEntered to rebuild
    this.map.updateFog(s)
    this.stars.sync(s)
    this.entities.sync(s)
    this.updateSelection()
  }

  /** Runs a blocking hero tween; the hero keeps its tweened position until it settles. */
  private animateHero(config: Parameters<Fx3D['tween']>[1], onEnd?: () => void) {
    const hero = this.entities.hero
    this.entities.heroLocked = true
    void this.gate.hold(this.fx.tween(hero.body, config).then(() => {
      if (hero !== this.entities.hero) return // rebuilt meanwhile (portal)
      this.entities.heroLocked = false
      onEnd?.()
      this.refresh()
    }))
  }

  private onMoved(e: Ev<'moved'>) {
    this.entities.heroPose.step(dirTo(e.from, e.to))
    this.animateHero({ x: e.to.c, z: e.to.r + HERO_DZ, duration: MOVE_MS, ease: 'Quad.easeOut' }, () => this.entities.heroPose.idle())
  }

  private onBumped(dir: Dir) {
    this.entities.heroPose.face(dir)
    this.nudge(dir)
  }

  /** Pushes the hero a little towards `dir` and back. */
  private nudge(dir: Dir) {
    const { body } = this.entities.hero
    const d = DELTA[dir]
    this.animateHero({ x: body.x + d.x * BUMP, z: body.z + d.z * BUMP, duration: BUMP_MS / 2, yoyo: true, ease: 'Sine.easeOut' })
  }

  private onDungeonEntered() {
    this.fadeRelease?.()
    const release = this.gate.acquire()
    this.fadeRelease = () => { this.fadeRelease = undefined; release() }
    this.rebuild()
    const cam = this.cameras.main
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => this.fadeRelease?.())
    cam.fadeIn(DUNGEON_FADE_MS)
  }

  private onDamageDealt(e: Ev<'damageDealt'>) {
    const view = this.entities.monster(e.monsterId)
    if (view) {
      void this.gate.hold(this.fx.flash(view))
      this.fx.floatText(view.body, damageText(e.amount, e.critical), COLORS.damage, e.critical, DAMAGE_FLOAT_MS)
    }
    if (e.critical || e.skill) void critShake(this)
    // Swings the weapon, lunging on skills only: the camera follows the hero, so a lunge jolts the view.
    const s = this.controller.getState()
    const m = s.dungeon.monsters.find((x) => x.id === e.monsterId)
    if (!m) return
    const dir = dirTo(s.player.pos, m.pos)
    if (this.entities.heroPose.attack(dir, e.skill) && e.skill) this.nudge(dir)
  }

  private onHealed(e: Ev<'healed'>) {
    this.fx.floatText(this.entities.hero.body, `+${e.amount}`, COLORS.heal)
    if (e.skill) this.entities.heroPose.cast(e.skill)
  }

  private onPlayerDamaged({ amount, monsterId }: Ev<'playerDamaged'>) {
    const s = this.controller.getState()
    const m = s.dungeon.monsters.find((x) => x.id === monsterId)
    if (m) this.entities.monster(m.id)?.pose?.attack(dirTo(m.pos, s.player.pos))
    void this.fx.flash(this.entities.hero)
    this.fx.floatText(this.entities.hero.body, damageText(amount, false), COLORS.damage, false, DAMAGE_FLOAT_MS)
  }

  private onMonsterDied(id: string) {
    const view = this.entities.detachMonster(id)
    if (view) void this.fx.death(view, monsters[view.monster!.kind].image)
    this.refresh()
  }

  private onNpcRemoved(id: string) {
    const view = this.entities.detachNpc(id)
    if (view) void this.fx.fadeAway(view, NPC_FADE_MS)
    this.refresh()
  }

  private onItemDropped(e: Ev<'itemDropped'>) {
    this.refresh()
    const view = this.entities.item(e.pos, e.itemId)
    if (view) void this.fx.pop(view)
  }

  private onPropSearched(e: Ev<'propSearched'>) {
    this.fx.rattle(this.map.prop(e.pos))
    const { text, color } = foundText(e)
    this.fx.floatText({ x: e.pos.c, z: e.pos.r }, text, color)
  }

  private updateSelection() {
    const s = this.controller.getState()
    const sel = s.selection
    const pos = selectedPos(s)
    if (pos) this.entities.heroPose.face(dirTo(s.player.pos, pos))
    this.fx.select(pos, sel?.kind === 'monster' ? COLORS.selectMonster : COLORS.selectNpc)
  }
}
