import * as Phaser from 'phaser'
import { selectedPos } from '../../core/rules/movement'
import type { Dir, GameEvent } from '../../core/types'
import { monsters } from '../../data'
import { AnimGate } from '../render/anim-gate'
import { EntityLayer, foot } from '../render/entity-layer'
import {
  bump, clearFx, COLORS, DAMAGE_FLOAT_MS, damageText, deathAnim, drawSelection, floatText, hitFlash,
} from '../render/fx'
import {
  ATTACK_FRAME, ATTACK_MS, attackAnim, ATTACKERS, attackSheet, DEATH_MS, deathSheet, DIERS, dirTo,
  MOVE_MS, SKILL_SHEETS, skillAnim, skillSheet, WALK_COLS, WALK_FRAME_PX, WALK_POSES, WALK_ROWS,
  walkAnim, WALKERS, walkSheet,
} from '../render/hero-pose'
import type { WalkPose } from '../render/hero-pose'
import { MapLayer } from '../render/map-layer'
import { MONSTER_ATTACKS, monsterAttackAnim, monsterAttackFrame, monsterAttackSheet, TURN_ROWS, turnAnim, turnSheet } from '../render/monster-pose'
import { DEPTH } from '../render/relief'
import { EntityLayer3D } from '../render3d/entity-layer-3d'
import { Fx3D } from '../render3d/fx-3d'
import { WALL_H } from '../render3d/geometry'
import { MapLayer3D } from '../render3d/map-layer-3d'
import { PIXEL_FONT, terrainKey, type SheetInfo } from '../scenes/BootScene'
import { chosenView, viewMode } from '../view-mode'
import { TILE } from '../zoom'
import {
  createPreviewDungeon, PREVIEW_TARGET_KIND, PREVIEW_THEME,
  type PreviewSlot, type PreviewSlotKind,
} from './sandbox'
import type { PreviewLayout, PreviewRenderer, PreviewSlots } from './controller'

type Ev<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>

const PREVIEW_ASSETS_READY = 'preview-assets-ready'
const THEME_SHEETS = ['floors', 'walls', 'motifs'] as const
const THEME_IMAGES = ['props', 'solid_dot_n', 'solid_diagonal_e', 'solid_diagonal_w', 'solid_diagonal_ne', 'solid_diagonal_nw'] as const
const STEP_SHARE = 0.6
const TARGET_IMAGE = monsters[PREVIEW_TARGET_KIND].image
const TARGET_KEY = `monsters/${TARGET_IMAGE}`
const MANIFEST_ALLOW = new Set([
  ...WALKERS.map((id) => `heroes/${id}`),
  TARGET_KEY,
  `${TARGET_KEY}_death`,
])

const DUAL_GAP = 10
const BUMP = 0.14
const BUMP_MS = 60
const SHAKE_PX = 3
const SHAKE_MS = 45
const PREVIEW_FOV = 34
const PREVIEW_PITCH = (46 * Math.PI) / 180
const PREVIEW_YAW = (24 * Math.PI) / 180
const ROOM_CENTER = { x: 1.55, y: 0.44, z: 1.65 }
const TORCH_POS = { x: 3.0, y: WALL_H + 0.35, z: 1.0 }
const DELTA: Record<Dir, { x: number; z: number }> = {
  up: { x: 0, z: -1 }, down: { x: 0, z: 1 }, left: { x: -1, z: 0 }, right: { x: 1, z: 0 },
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const isWebGL = (r: Phaser.Game['renderer']) => r instanceof Phaser.Renderer.WebGL.WebGLRenderer

/**
 * Loads only the real game assets needed for the class preview (crypt theme, all 4 hero
 * idle/walk/attack/skill/death sheets, practice Skeleton sheets, pixel font) using the
 * exact same keys and animation definitions as `BootScene`.
 */
class PreviewBootScene extends Phaser.Scene {
  constructor() { super('preview-boot') }

  preload() {
    this.load.setPath('assets/')
    for (const img of THEME_SHEETS)
      this.load.spritesheet(terrainKey(PREVIEW_THEME, img), `terrains/${PREVIEW_THEME}/${img}.png`, { frameWidth: TILE, frameHeight: TILE })
    for (const img of THEME_IMAGES)
      this.load.image(terrainKey(PREVIEW_THEME, img), `terrains/${PREVIEW_THEME}/${img}.png`)
    for (const id of WALKERS)
      this.load.spritesheet(walkSheet(`heroes/${id}`), `heroes/${id}_walk.png`, { frameWidth: WALK_FRAME_PX, frameHeight: WALK_FRAME_PX })
    for (const id of ATTACKERS)
      this.load.spritesheet(attackSheet(`heroes/${id}`), `heroes/${id}_attack.png`, ATTACK_FRAME)
    for (const id of DIERS)
      this.load.spritesheet(deathSheet(`heroes/${id}`), `heroes/${id}_death.png`, ATTACK_FRAME)
    for (const { hero, skill } of SKILL_SHEETS)
      this.load.spritesheet(skillSheet(`heroes/${hero}`, skill), `heroes/${hero}_${skill}.png`, ATTACK_FRAME)
    this.load.font(PIXEL_FONT, 'font/OpenSansPXBold.ttf', 'truetype')
    this.load.json('manifest', 'sprites/manifest.json')
    this.load.once('filecomplete-json-manifest', (_k: string, _t: string, manifest: Record<string, SheetInfo>) => {
      for (const [key, s] of Object.entries(manifest)) {
        if (!MANIFEST_ALLOW.has(key)) continue
        const size = { frameWidth: s.frameWidth, frameHeight: s.frameHeight }
        this.load.spritesheet(key, s.url.replace(/^assets\//, ''), size)
        if (key === TARGET_KEY) this.load.spritesheet(turnSheet(key), `${turnSheet(key)}.png`, size)
      }
      const targetInfo = manifest[TARGET_KEY]
      if (targetInfo && MONSTER_ATTACKS.some((a) => a.image === TARGET_IMAGE)) {
        const key = monsterAttackSheet(TARGET_KEY)
        this.load.spritesheet(key, `${key}.png`, monsterAttackFrame(targetInfo))
      }
    })
  }

  create() {
    const manifest = this.cache.json.get('manifest') as Record<string, SheetInfo> | undefined
    if (manifest) {
      for (const [key, s] of Object.entries(manifest)) {
        if (!MANIFEST_ALLOW.has(key)) continue
        this.anims.create({
          key,
          frameRate: s.frameRate,
          frames: s.durations.map((duration, frame) => ({ key, frame, duration })),
          repeat: key.endsWith('_death') ? 0 : -1,
        })
        if (key === TARGET_KEY) this.createTurning(turnSheet(key), s.durations, (dir) => turnAnim(key, dir), TURN_ROWS, -1)
      }
    }
    for (const id of WALKERS) this.createWalk(`heroes/${id}`)
    for (const id of ATTACKERS) this.createTurning(attackSheet(`heroes/${id}`), ATTACK_MS, (dir) => attackAnim(`heroes/${id}`, dir))
    for (const id of DIERS) {
      const key = deathSheet(`heroes/${id}`)
      this.anims.create({ key, frames: DEATH_MS.map((duration, frame) => ({ key, frame, duration })) })
    }
    for (const { hero, skill, ms, turns } of SKILL_SHEETS) {
      const key = skillSheet(`heroes/${hero}`, skill)
      if (turns) this.createTurning(key, ms, (dir) => skillAnim(`heroes/${hero}`, skill, dir))
      else this.anims.create({ key: skillAnim(`heroes/${hero}`, skill), frames: ms.map((duration, frame) => ({ key, frame, duration })) })
    }
    const targetAtk = MONSTER_ATTACKS.find((a) => a.image === TARGET_IMAGE)
    if (targetAtk) this.createTurning(monsterAttackSheet(TARGET_KEY), targetAtk.ms, (dir) => monsterAttackAnim(TARGET_KEY, dir))
    this.game.events.emit(PREVIEW_ASSETS_READY)
  }

  private createTurning(key: string, ms: readonly number[], animKey: (dir: Dir) => string, rows = WALK_ROWS, repeat = 0) {
    rows.forEach((dir, row) => this.anims.create({
      key: animKey(dir),
      frames: ms.map((duration, col) => ({ key, frame: row * ms.length + col, duration })),
      repeat,
    }))
  }

  private createWalk(heroKey: string) {
    const key = walkSheet(heroKey)
    WALK_ROWS.forEach((dir, row) => {
      const frame = (col: number, duration: number) => ({ key, frame: row * WALK_COLS + col, duration })
      for (const [pose, col] of Object.entries(WALK_POSES) as [WalkPose, number][]) {
        const step = Math.round(MOVE_MS * STEP_SHARE)
        this.anims.create({
          key: walkAnim(heroKey, dir, pose),
          frames: pose === 'stand' ? [frame(col, MOVE_MS)] : [frame(col, step), frame(WALK_POSES.stand, MOVE_MS - step)],
        })
      }
    })
  }
}

/** One transparent World3D crypt diorama bound to a single isolated PreviewSlot. */
class Diorama3D {
  readonly world: Phaser.GameObjects.World3D
  private torch: Phaser.GameObjects.Light3D
  private map: MapLayer3D
  private entities: EntityLayer3D
  private fx: Fx3D
  private gate: AnimGate
  private offs: (() => void)[] = []
  private hasEntities = false
  private baseX = 0
  private baseY = 0
  private shakeTween?: Phaser.Tweens.Tween

  constructor(private scene: Phaser.Scene, readonly slot: PreviewSlot, x: number, y: number, w: number, h: number) {
    this.baseX = x
    this.baseY = y
    this.world = scene.add.world3D(x, y, Math.max(2, w), Math.max(2, h)).setOrigin(0)
    this.world
      .setBackgroundColor(0x000000, 0)
      .setAmbientColor(0x989aa8)
      .setDirectionalLight(0.45, -1, -0.4, 0xffffff, 0.5)
    this.torch = this.world.addLight(TORCH_POS.x, TORCH_POS.y, TORCH_POS.z, 6, 0xffbe76, 0.9)
    this.gate = new AnimGate((b) => this.slot.getController()?.setAnimating(b))
    this.map = new MapLayer3D(scene, this.world)
    this.entities = new EntityLayer3D(scene, this.world)
    this.fx = new Fx3D(scene, this.world, (v) => this.entities.remove(v))

    const bus = slot.bus
    this.offs = [
      bus.on('damageDealt', (e) => this.onDamageDealt(e)),
      bus.on('playerDamaged', (e) => this.onPlayerDamaged(e)),
      bus.on('healed', (e) => this.onHealed(e)),
      bus.on('monsterDied', (e) => this.onMonsterDied(e.monsterId)),
      bus.on('stateChanged', () => this.refresh()),
    ]
    this.rebuild()
  }

  setRect(x: number, y: number, w: number, h: number, visible: boolean): void {
    this.baseX = x
    this.baseY = y
    this.stopShake()
    this.world.setPosition(x, y).setVisible(visible)
    if (visible && w >= 2 && h >= 2) {
      this.world.resize(Math.floor(w), Math.floor(h))
      this.syncCamera()
    }
  }

  rebuild(): void {
    this.stopShake()
    this.gate.reset()
    this.fx.clear()
    this.world.removeAll()
    this.torch.setPosition(TORCH_POS.x, TORCH_POS.y, TORCH_POS.z)

    const s = this.slot.getState()
    if (!s) {
      this.hasEntities = false
      this.map.build(createPreviewDungeon(false))
      return
    }
    this.map.build(s.dungeon)
    this.entities.build(s)
    this.map.updateFog(s)
    this.hasEntities = true
    const pos = selectedPos(s)
    this.entities.heroPose.face(pos ? dirTo(s.player.pos, pos) : 'down')
    this.fx.select(pos, COLORS.selectMonster)
  }

  private syncCamera(): void {
    const w = Math.max(2, this.world.width)
    const h = Math.max(2, this.world.height)
    const aspect = Math.max(0.5, w / h)
    const tanV = Math.tan(((PREVIEW_FOV / 2) * Math.PI) / 180)
    const dist = Math.max(2.35 / tanV, 2.75 / (tanV * aspect))
    const horiz = dist * Math.cos(PREVIEW_PITCH)
    const cam = this.world.camera
    cam.setPerspective(PREVIEW_FOV, dist * 0.25, dist * 2.5)
    cam.setPosition(
      ROOM_CENTER.x + horiz * Math.sin(PREVIEW_YAW),
      ROOM_CENTER.y + dist * Math.sin(PREVIEW_PITCH),
      ROOM_CENTER.z + horiz * Math.cos(PREVIEW_YAW),
    )
    cam.lookAt(ROOM_CENTER.x, ROOM_CENTER.y, ROOM_CENTER.z)
    cam.update()
  }

  update(delta: number): void {
    if (!this.world.visible) return
    this.syncCamera()
    this.map.update(delta)
    if (this.hasEntities) this.entities.updateOverlay()
    this.fx.update()
  }

  destroy(): void {
    this.stopShake()
    this.gate.reset()
    this.fx.clear()
    for (const off of this.offs.splice(0)) off()
    this.world.destroy()
  }

  private textScale(): number {
    return Math.max(1.3, Math.min(2.1, this.world.width / 130))
  }

  private refresh(): void {
    const s = this.slot.getState()
    if (!s || !this.hasEntities) return
    this.map.updateFog(s)
    this.entities.sync(s)
    const pos = selectedPos(s)
    if (pos) this.entities.heroPose.face(dirTo(s.player.pos, pos))
    this.fx.select(pos, COLORS.selectMonster)
  }

  private nudge(dir: Dir): void {
    if (!this.hasEntities) return
    const hero = this.entities.hero
    const d = DELTA[dir]
    this.entities.heroLocked = true
    void this.gate.hold(this.fx.tween(hero.body, {
      x: hero.body.x + d.x * BUMP,
      z: hero.body.z + d.z * BUMP,
      duration: BUMP_MS / 2,
      yoyo: true,
      ease: 'Sine.easeOut',
    }).then(() => {
      if (!this.hasEntities || hero !== this.entities.hero) return
      this.entities.heroLocked = false
      this.refresh()
    }))
  }

  private microShake(): void {
    if (prefersReducedMotion()) return
    this.stopShake()
    this.shakeTween = this.scene.tweens.add({
      targets: this.world,
      x: { from: this.baseX - SHAKE_PX, to: this.baseX + SHAKE_PX },
      duration: SHAKE_MS,
      yoyo: true,
      repeat: 1,
      onComplete: () => { this.world.x = this.baseX; this.shakeTween = undefined },
      onStop: () => { this.world.x = this.baseX; this.shakeTween = undefined },
    })
  }

  private stopShake(): void {
    this.shakeTween?.stop()
    this.shakeTween = undefined
    if (this.world?.scene) this.world.setPosition(this.baseX, this.baseY)
  }

  private onDamageDealt(e: Ev<'damageDealt'>): void {
    if (!this.hasEntities || !this.world.visible) return
    const view = this.entities.monster(e.monsterId)
    if (view) {
      void this.gate.hold(this.fx.flash(view))
      this.fx.floatText(view.body, damageText(e.amount, e.critical), COLORS.damage, e.critical, DAMAGE_FLOAT_MS, this.textScale())
    }
    if (e.critical || e.skill) this.microShake()
    const s = this.slot.getState()
    const m = s?.dungeon.monsters.find((x) => x.id === e.monsterId)
    if (!s || !m) return
    const dir = dirTo(s.player.pos, m.pos)
    if (this.entities.heroPose.attack(dir, e.skill) && e.skill) this.nudge(dir)
  }

  private onHealed(e: Ev<'healed'>): void {
    if (!this.hasEntities || !this.world.visible) return
    this.fx.floatText(this.entities.hero.body, `+${e.amount}`, COLORS.heal, false, DAMAGE_FLOAT_MS, this.textScale())
    if (e.skill) this.entities.heroPose.cast(e.skill)
  }

  private onPlayerDamaged({ amount, monsterId }: Ev<'playerDamaged'>): void {
    if (!this.hasEntities || !this.world.visible) return
    const s = this.slot.getState()
    const m = s?.dungeon.monsters.find((x) => x.id === monsterId)
    if (s && m) this.entities.monster(m.id)?.pose?.attack(dirTo(m.pos, s.player.pos))
    void this.fx.flash(this.entities.hero)
    this.fx.floatText(this.entities.hero.body, damageText(amount, false), COLORS.damage, false, DAMAGE_FLOAT_MS, this.textScale())
  }

  private onMonsterDied(id: string): void {
    if (!this.hasEntities) return
    const view = this.entities.detachMonster(id)
    if (view) void this.fx.death(view, monsters[view.monster!.kind].image)
    this.refresh()
  }
}

interface Scene3DData {
  slots: PreviewSlots
  layout: PreviewLayout
  activeMode: PreviewSlotKind
}

/**
 * Single Phaser scene hosting both Attack and Skill 3D dioramas in one WebGL context.
 * Desktop renders both side-by-side; tablet/mobile displays only the active arena full-width.
 */
class ClassPreview3DScene extends Phaser.Scene {
  private slots!: PreviewSlots
  private layout: PreviewLayout = 'dual'
  private activeMode: PreviewSlotKind = 'attack'
  private dioramas!: Record<PreviewSlotKind, Diorama3D>

  constructor() { super('preview-3d') }

  init(data: Scene3DData) {
    this.slots = data.slots
    this.layout = data.layout
    this.activeMode = data.activeMode
  }

  create() {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)')
    const w = Math.max(2, this.scale.width)
    const h = Math.max(2, this.scale.height)
    const half = Math.max(2, Math.floor((w - DUAL_GAP) / 2))
    this.dioramas = {
      attack: new Diorama3D(this, this.slots.attack, 0, 0, half, h),
      skill: new Diorama3D(this, this.slots.skill, half + DUAL_GAP, 0, w - half - DUAL_GAP, h),
    }
    this.applyLayout()

    const onResize = () => this.applyLayout()
    const onPointerDown = (p: Phaser.Input.Pointer) => {
      if (this.layout === 'single') {
        this.slots[this.activeMode].trigger()
        return
      }
      const kind: PreviewSlotKind = p.x < this.scale.width / 2 ? 'attack' : 'skill'
      this.slots[kind].trigger()
    }
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.input.on(Phaser.Input.Events.POINTER_DOWN, onPointerDown)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize)
      this.input.off(Phaser.Input.Events.POINTER_DOWN, onPointerDown)
      this.dioramas.attack.destroy()
      this.dioramas.skill.destroy()
    })
  }

  update(_time: number, delta: number) {
    this.dioramas.attack.update(delta)
    this.dioramas.skill.update(delta)
  }

  setLayout(layout: PreviewLayout, activeMode: PreviewSlotKind): void {
    this.layout = layout
    this.activeMode = activeMode
    if (this.dioramas) this.applyLayout()
  }

  rebuildSlot(kind: PreviewSlotKind): void {
    this.dioramas?.[kind]?.rebuild()
  }

  private applyLayout(): void {
    const w = Math.max(2, this.scale.width)
    const h = Math.max(2, this.scale.height)
    if (this.layout === 'dual') {
      const leftW = Math.max(2, Math.floor((w - DUAL_GAP) / 2))
      const rightX = leftW + DUAL_GAP
      const rightW = Math.max(2, w - rightX)
      this.dioramas.attack.setRect(0, 0, leftW, h, true)
      this.dioramas.skill.setRect(rightX, 0, rightW, h, true)
    } else {
      this.dioramas.attack.setRect(0, 0, w, h, this.activeMode === 'attack')
      this.dioramas.skill.setRect(0, 0, w, h, this.activeMode === 'skill')
    }
  }
}

interface Scene2DData {
  slot: PreviewSlot
  rect: { x: number; y: number; w: number; h: number; visible: boolean }
}

/** 2D Canvas fallback scene using the real `MapLayer` and `EntityLayer` when WebGL is unavailable or `?2d` is set. */
class ClassPreview2DScene extends Phaser.Scene {
  private slot!: PreviewSlot
  private map!: MapLayer
  private entities!: EntityLayer
  private gate!: AnimGate
  private selection!: Phaser.GameObjects.Graphics
  private hasEntities = false
  private rect = { x: 0, y: 0, w: 200, h: 160, visible: true }

  constructor(key: string) { super(key) }

  init(data: Scene2DData) {
    this.slot = data.slot
    this.rect = data.rect
  }

  create() {
    this.gate = new AnimGate((b) => this.slot.getController()?.setAnimating(b))
    this.map = new MapLayer(this)
    this.entities = new EntityLayer(this)
    this.selection = this.add.graphics().setDepth(DEPTH.select)
    this.applyRect()
    this.rebuild()

    const bus = this.slot.bus
    const offs = [
      bus.on('damageDealt', (e) => this.onDamageDealt(e)),
      bus.on('playerDamaged', (e) => this.onPlayerDamaged(e)),
      bus.on('healed', (e) => this.onHealed(e)),
      bus.on('monsterDied', (e) => this.onMonsterDied(e.monsterId)),
      bus.on('stateChanged', () => this.refresh()),
    ]
    const onPointerDown = (p: Phaser.Input.Pointer) => {
      if (!this.rect.visible) return
      if (p.x >= this.rect.x && p.x <= this.rect.x + this.rect.w) this.slot.trigger()
    }
    this.input.on(Phaser.Input.Events.POINTER_DOWN, onPointerDown)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN, onPointerDown)
      for (const off of offs) off()
      this.gate.reset()
    })
  }

  setRect(rect: { x: number; y: number; w: number; h: number; visible: boolean }): void {
    this.rect = rect
    if (this.cameras?.main) this.applyRect()
  }

  rebuild(): void {
    this.gate.reset()
    clearFx(this)
    const s = this.slot.getState()
    if (!s) {
      this.hasEntities = false
      this.map.build(createPreviewDungeon(false))
      drawSelection(this.selection, null, COLORS.selectMonster)
      return
    }
    this.map.build(s.dungeon)
    this.entities.build(s)
    this.map.updateFog(s)
    this.hasEntities = true
    const pos = selectedPos(s)
    this.entities.heroPose.face(pos ? dirTo(s.player.pos, pos) : 'down')
    drawSelection(this.selection, pos, COLORS.selectMonster)
  }

  private applyRect(): void {
    const cam = this.cameras.main
    cam.setVisible(this.rect.visible)
    cam.setBackgroundColor('rgba(0,0,0,0)')
    if (!this.rect.visible) return
    const w = Math.max(2, Math.floor(this.rect.w))
    const h = Math.max(2, Math.floor(this.rect.h))
    cam.setViewport(Math.floor(this.rect.x), Math.floor(this.rect.y), w, h)
    const zoom = Math.max(1, Math.min(w / (4.8 * TILE), h / (4.8 * TILE)))
    cam.setZoom(zoom)
    cam.centerOn(2 * TILE, 2 * TILE - 4)
  }

  private refresh(): void {
    const s = this.slot.getState()
    if (!s || !this.hasEntities) return
    this.map.updateFog(s)
    this.entities.sync(s)
    const pos = selectedPos(s)
    if (pos) this.entities.heroPose.face(dirTo(s.player.pos, pos))
    drawSelection(this.selection, pos, COLORS.selectMonster)
  }

  private onDamageDealt(e: Ev<'damageDealt'>): void {
    if (!this.hasEntities || !this.rect.visible) return
    const s = this.slot.getState()
    const m = s?.dungeon.monsters.find((x) => x.id === e.monsterId)
    const view = this.entities.monster(e.monsterId)
    if (view) void this.gate.hold(hitFlash(view.sprite))
    if (m) void floatText(this, { x: m.pos.c * TILE + TILE / 2, y: m.pos.r * TILE }, damageText(e.amount, e.critical), { color: COLORS.damage, big: e.critical, ms: DAMAGE_FLOAT_MS })
    if (s && m) {
      const dir = dirTo(s.player.pos, m.pos)
      if (this.entities.heroPose.attack(dir, e.skill) && e.skill) {
        const hero = this.entities.hero
        this.entities.heroLocked = true
        void this.gate.hold(bump(this, hero, dir).then(() => {
          if (!this.hasEntities || hero !== this.entities.hero) return
          this.entities.heroLocked = false
          const p = this.slot.getState()?.player.pos
          if (p) hero.setPosition(foot(p).x, foot(p).y)
        }))
      }
    }
  }

  private onHealed(e: Ev<'healed'>): void {
    if (!this.hasEntities || !this.rect.visible) return
    const h = this.entities.hero
    void floatText(this, { x: h.x, y: h.y - TILE }, `+${e.amount}`, { color: COLORS.heal })
    if (e.skill) this.entities.heroPose.cast(e.skill)
  }

  private onPlayerDamaged({ amount, monsterId }: Ev<'playerDamaged'>): void {
    if (!this.hasEntities || !this.rect.visible) return
    const s = this.slot.getState()
    const m = s?.dungeon.monsters.find((x) => x.id === monsterId)
    if (s && m) this.entities.monster(m.id)?.pose.attack(dirTo(m.pos, s.player.pos))
    void hitFlash(this.entities.hero)
    const h = this.entities.hero
    void floatText(this, { x: h.x, y: h.y - TILE }, damageText(amount, false), { color: COLORS.damage, ms: DAMAGE_FLOAT_MS })
  }

  private onMonsterDied(id: string): void {
    if (!this.hasEntities) return
    const view = this.entities.detachMonster(id)
    const m = this.slot.getState()?.dungeon.monsters.find((x) => x.id === id)
    if (view && m) void deathAnim(view.root, view.sprite, monsters[m.kind].image)
    else view?.root.destroy()
    this.refresh()
  }
}

/** Real Phaser renderer mounting one single canvas & loop inside `host`. */
export function createPhaserRenderer(
  host: HTMLElement,
  slots: PreviewSlots,
  initialLayout: PreviewLayout,
  initialMode: PreviewSlotKind,
): PreviewRenderer {
  let layout = initialLayout
  let activeMode = initialMode
  let destroyed = false
  let ready = false
  let scene3d: ClassPreview3DScene | null = null
  let scenes2d: Record<PreviewSlotKind, ClassPreview2DScene> | null = null
  let game: Phaser.Game | null = null
  let resizeObserver: ResizeObserver | null = null

  const computeRects = (w: number, h: number) => {
    const leftW = Math.max(2, Math.floor((w - DUAL_GAP) / 2))
    const rightX = leftW + DUAL_GAP
    const rightW = Math.max(2, w - rightX)
    return layout === 'dual'
      ? {
          attack: { x: 0, y: 0, w: leftW, h, visible: true },
          skill: { x: rightX, y: 0, w: rightW, h, visible: true },
        }
      : {
          attack: { x: 0, y: 0, w, h, visible: activeMode === 'attack' },
          skill: { x: 0, y: 0, w, h, visible: activeMode === 'skill' },
        }
  }

  const sync2DLayout = () => {
    if (!scenes2d || !game) return
    const rects = computeRects(Math.max(2, game.scale.width), Math.max(2, game.scale.height))
    scenes2d.attack.setRect(rects.attack)
    scenes2d.skill.setRect(rects.skill)
  }

  const onVisibility = () => {
    if (!game || destroyed) return
    if (document.hidden) game.loop.sleep()
    else game.loop.wake()
  }

  try {
    const rect = host.getBoundingClientRect()
    const initW = Math.max(2, Math.floor(rect.width) || 320)
    const initH = Math.max(2, Math.floor(rect.height) || 180)
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host,
      transparent: true,
      render: { pixelArt: true, antialias: false },
      scale: { mode: Phaser.Scale.NONE, width: initW, height: initH },
      scene: PreviewBootScene,
    })

    game.events.once(Phaser.Core.Events.DESTROY, () => {
      if (game?.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
        game.renderer.gl.getExtension('WEBGL_lose_context')?.loseContext()
      }
    })

    game.events.once(PREVIEW_ASSETS_READY, () => {
      if (destroyed || !game) return
      ready = true
      const view = viewMode(chosenView(), isWebGL(game.renderer))
      if (view === '3d') {
        scene3d = new ClassPreview3DScene()
        game.scene.add('preview-3d', scene3d, true, { slots, layout, activeMode })
      } else {
        const rects = computeRects(Math.max(2, game.scale.width), Math.max(2, game.scale.height))
        const atkScene = new ClassPreview2DScene('preview-2d-attack')
        const sklScene = new ClassPreview2DScene('preview-2d-skill')
        scenes2d = { attack: atkScene, skill: sklScene }
        game.scene.add('preview-2d-attack', atkScene, true, { slot: slots.attack, rect: rects.attack })
        game.scene.add('preview-2d-skill', sklScene, true, { slot: slots.skill, rect: rects.skill })
      }
      if (document.hidden) game.loop.sleep()
    })

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        if (destroyed || !game) return
        const box = entries[0]?.contentRect
        if (!box) return
        const w = Math.floor(box.width)
        const h = Math.floor(box.height)
        if (w < 2 || h < 2) return
        if (w !== game.scale.width || h !== game.scale.height) {
          game.scale.resize(w, h)
          sync2DLayout()
        }
      })
      resizeObserver.observe(host)
    }

    document.addEventListener('visibilitychange', onVisibility)
  } catch {
    // Headless DOM test environments without canvas/WebGL keep the pure sandbox active without crashing.
    game = null
  }

  return {
    setLayout(nextLayout, nextMode) {
      layout = nextLayout
      activeMode = nextMode
      if (!ready || destroyed) return
      scene3d?.setLayout(layout, activeMode)
      sync2DLayout()
    },
    rebuild(kind) {
      if (!ready || destroyed) return
      scene3d?.rebuildSlot(kind)
      scenes2d?.[kind]?.rebuild()
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      document.removeEventListener('visibilitychange', onVisibility)
      resizeObserver?.disconnect()
      resizeObserver = null
      if (game) {
        if (scene3d) { game.scene.stop('preview-3d'); game.scene.remove('preview-3d') }
        if (scenes2d) {
          game.scene.stop('preview-2d-attack'); game.scene.remove('preview-2d-attack')
          game.scene.stop('preview-2d-skill'); game.scene.remove('preview-2d-skill')
        }
        game.destroy(true)
        game = null
      }
      scene3d = null
      scenes2d = null
    },
  }
}
