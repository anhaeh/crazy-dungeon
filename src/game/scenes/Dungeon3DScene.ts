/**
 * SPIKE, throwaway: the dungeon as a 3D diorama with Phaser's World3D. Open the game with `?3d`
 * (or `?3d=35` for another camera pitch in degrees). Same key and data as `DungeonScene`.
 * 1 unit = 1 tile; column → x, row → z, up → y.
 */
import * as Phaser from 'phaser'
import type { Bus } from '../../bridge/bus'
import type { Controller } from '../../bridge/controller'
import { monsterMaxHealth } from '../../core/rules/combat'
import { passiveHint } from '../../core/state'
import { key } from '../../core/types'
import type { Dir, MonsterState, Pos, Theme, Tile } from '../../core/types'
import { monsters, terrains } from '../../data'
import { AnimGate } from '../render/anim-gate'
import { COLORS, critShake, damageText, levelUpFlash, MOVE_MS } from '../render/fx'
import { isFogged } from '../render/map-layer'
import { computeZoom, TILE } from '../zoom'
import { itemKey, PIXEL_FONT, PORTAL_KEY, terrainKey } from './BootScene'
import type { DungeonSceneData } from './DungeonScene'

type Mesh = Phaser.GameObjects.Mesh3D
type Billboard = Phaser.GameObjects.Billboard3D
interface View { body: Billboard; shadow: Mesh; level?: Phaser.GameObjects.Text; monster?: MonsterState }

const QUERY = new URLSearchParams(location.search)
/** Measuring knobs: `?fps` shows the frame rate, `&shadow=1024|512|0` and `&res=1|0.75|0.5` lower the quality. */
const SHOW_FPS = QUERY.has('fps')
const SHADOW_SIZE = Number(QUERY.get('shadow') ?? 1024)
const RES = Phaser.Math.Clamp(Number(QUERY.get('res')) || 1, 0.25, 1)
const PITCH = Phaser.Math.DegToRad(Phaser.Math.Clamp(Number(QUERY.get('3d')) || 50, 20, 80))
const FOV = 35
const TILES_ACROSS = 8 // same width as the 2D view
/** Walls stay low enough never to hide someone standing in the middle of the cell behind them. */
const WALL_H = Phaser.Math.Clamp(0.5 * Math.tan(PITCH), 0.3, 0.6)
/** Upright sprites look squashed from above; stretching them restores their drawn proportions. */
const STRETCH = 1 / Math.cos(PITCH)
/** In the wall art, rows from here down are the south face; the rows just above are the roof's lip. */
const FACE_ROW = 12
const LIP = 4
const WALL_SUFFIXES = ['', '_e', '_es', '_esw', '_ew', '_n', '_ne', '_nes', '_nesw', '_new', '_ns', '_nsw', '_nw', '_s', '_sw', '_w']
const FLOORS = ['base', 'base_a', 'base_b']
const CELL = TILE + 2 // atlas cells keep a 1 px gutter
const THEME_LIGHT: Record<Theme, number> = { cave: 0xffc890, crypt: 0xb8c8ff, plateau: 0xfff0c8, inferno: 0xff9060 }
const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

export class Dungeon3DScene extends Phaser.Scene {
  private controller!: Controller
  private bus!: Bus
  private gate!: AnimGate
  private world!: Phaser.GameObjects.World3D
  private torch!: Phaser.GameObjects.Light3D
  private hero!: View
  private heroLocked = false
  private selection!: Mesh
  private bars!: Phaser.GameObjects.Graphics
  private cells = new Map<string, Mesh>()
  private hints = new Map<string, Mesh>()
  private actors = new Map<string, View>() // monsters and NPCs, by id
  private items = new Map<string, View>()

  constructor() { super('dungeon') }

  init(data: DungeonSceneData) { this.controller = data.controller; this.bus = data.bus }

  create() {
    this.gate = new AnimGate((b) => this.controller.setAnimating(b))
    this.makeSharedTextures()
    this.world = this.add.world3D(0, 0, this.scale.width * RES, this.scale.height * RES).setOrigin(0).setScale(1 / RES)
    this.world.setBackgroundColor(0x050507).setAmbientColor(0x8a8a98)
      .setDirectionalLight(0.5, -1, -0.45, 0xffffff, 0.45)
    if (SHADOW_SIZE > 0) this.world.setShadows(24, SHADOW_SIZE, 0.6)
    this.world.camera.setPerspective(FOV, 1, 120)
    this.torch = this.world.addLight(0, 1.2, 0, 5.5, 0xffffff, 0.7)
    this.bars = this.add.graphics().setDepth(1)
    this.rebuild()
    if (SHOW_FPS) this.showFps()

    const refresh = () => this.sync()
    const bus = this.bus
    const offs = [
      bus.on('dungeonEntered', () => {
        const release = this.gate.acquire()
        this.rebuild()
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, release)
        this.cameras.main.fadeIn(200)
      }),
      bus.on('moved', (e) => this.animateHero({ x: e.to.c, z: e.to.r, duration: MOVE_MS, ease: 'Quad.easeOut' })),
      bus.on('bumped', (e) => {
        const [dx, dz] = DELTA[e.dir]
        const b = this.hero.body
        this.animateHero({ x: b.x + dx * 0.15, z: b.z + dz * 0.15, duration: 30, yoyo: true })
      }),
      bus.on('selected', refresh),
      bus.on('damageDealt', (e) => {
        const v = this.actors.get(e.monsterId)
        if (v) {
          void this.gate.hold(this.flash(v.body))
          this.floatText(v.body, damageText(e.amount, e.critical), COLORS.damage, e.critical)
        }
        if (e.critical) void critShake(this)
      }),
      bus.on('playerDamaged', (e) => { void this.flash(this.hero.body); this.floatText(this.hero.body, damageText(e.amount, false), COLORS.damage) }),
      bus.on('healed', (e) => this.floatText(this.hero.body, `+${e.amount}`, COLORS.heal)),
      bus.on('monsterDied', (e) => this.die(e.monsterId)),
      bus.on('levelUp', () => void levelUpFlash(this)),
      ...(['stateChanged', 'fogChanged', 'npcRemoved', 'itemPicked', 'itemDropped'] as const).map((t) => bus.on(t, refresh)),
    ]
    const onResize = (size: Phaser.Structs.Size) => this.world.resize(size.width * RES, size.height * RES)
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize)
      for (const off of offs) off()
      this.gate.reset()
    })
  }

  /** Runs after the tweens of the frame: camera, torch, shadows and 2D labels follow what moved. */
  update() {
    const { x, z } = this.hero.body
    const cam = this.world.camera
    const dist = TILES_ACROSS / (2 * Math.tan(Phaser.Math.DegToRad(FOV) / 2) * (this.world.width / this.world.height))
    cam.setPosition(x, 0.3 + dist * Math.sin(PITCH), z + dist * Math.cos(PITCH))
    cam.lookAt(x, 0.3, z)
    cam.update() // labels below project through this frame's matrix
    this.torch.setPosition(x, 1.2, z + 0.3)
    this.hero.shadow.setPosition(x, 0.02, z)

    const px = computeZoom(this.scale.width)
    this.bars.clear()
    for (const { body, level, monster } of this.actors.values()) {
      if (!monster || !level) continue
      level.setVisible(body.visible)
      if (!body.visible) continue
      const foot = this.toScreen(body.x, 0, body.z + 0.35)
      const [w, h, left] = [TILE * px, 2 * px, foot.x - (TILE * px) / 2]
      level.setPosition(left, foot.y - TILE * px)
      if (monster.damage <= 0) continue
      const max = monsterMaxHealth(monster)
      this.bars.fillStyle(0x000000, 0.8).fillRect(left, foot.y, w, h)
      this.bars.fillStyle(0xc01010).fillRect(left, foot.y, (w * Math.max(0, max - monster.damage)) / max, h)
    }
  }

  /** World point → screen px; the world may be drawn smaller than the screen. */
  private toScreen(x: number, y: number, z: number) {
    const p = this.world.camera.project(x, y, z)
    return { x: p.x / RES, y: p.y / RES }
  }

  /** Average fps, slowest frame and draw calls over each half second. */
  private showFps() {
    const label = this.add.text(8, 110, '', { fontFamily: 'monospace', fontSize: '14px', color: '#7CFC00', backgroundColor: '#000000c0' }).setDepth(10)
    let [frames, worst, since, last] = [0, 0, performance.now(), performance.now()]
    const tick = () => {
      const now = performance.now()
      frames++
      worst = Math.max(worst, now - last)
      last = now
      if (now - since < 500) return
      label.setText(`${Math.round((frames * 1000) / (now - since))} fps\npeor ${Math.round(worst)} ms\n${this.world.drawCalls} draws\nsombra ${SHADOW_SIZE} res ${RES}`)
      ;[frames, worst, since] = [0, 0, now]
    }
    this.events.on(Phaser.Scenes.Events.UPDATE, tick)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.UPDATE, tick))
  }

  private rebuild() {
    this.tweens.killAll()
    for (const v of this.actors.values()) v.level?.destroy()
    this.world.removeAll()
    for (const m of [this.cells, this.hints, this.actors, this.items]) m.clear()
    this.heroLocked = false

    const s = this.controller.getState()
    const d = s.dungeon
    const atlas = this.themeAtlas(d.theme)
    this.torch.color = THEME_LIGHT[d.theme]
    d.tiles.forEach((row, r) => row.forEach((tile, c) => {
      const pos = { r, c }
      this.cells.set(key(pos), this.buildCell(atlas, pos, tile, d.wallSprites[key(pos)]?.imageWall ?? ''))
    }))
    this.selection = this.world.addPlane(0, 0.03, 0, 1, 1, 'spike:select').setLighting(false).setTransparent()
    this.hero = this.addView(`heroes/${s.player.classId}`, s.player.pos)
    this.sync()
  }

  private buildCell(atlas: string, { r, c }: Pos, tile: Tile, suffix: string): Mesh {
    if (tile === 'P') return this.world.addPlane(c, 0, r, 1, 1, PORTAL_KEY).setLighting(false)
    if (terrains[tile].available) return this.world.addPlane(c, 0, r, 1, 1, atlas, terrains[tile].image)
    return this.world.addBox(c, WALL_H / 2, r, 1, WALL_H, 1, atlas, [`top${suffix}`, 'top', 'face'])
  }

  private addView(texture: string, { r, c }: Pos, animated = true): View {
    const body = this.world.addBillboard(c, 0, r, texture)
    const big = Math.max(body.frame.realWidth, body.frame.realHeight)
    body.setSizeToFrame(1 / Math.max(TILE, big)).setScale(1, STRETCH, 1).setLighting(false)
    if (animated) body.play(texture)
    const shadow = this.world.addPlane(c, 0.02, r, 0.75, 0.45, 'spike:blob').setLighting(false).setTransparent()
    return { body, shadow }
  }

  private place(v: View, { r, c }: Pos, visible: boolean) {
    v.body.setPosition(c, 0, r).setVisible(visible)
    v.shadow.setPosition(c, 0.02, r).setVisible(visible)
  }

  private drop(v: View) { v.level?.destroy(); this.world.remove(v.body); this.world.remove(v.shadow) }

  private sync() {
    const s = this.controller.getState()
    const d = s.dungeon
    const visible = (p: Pos) => !isFogged(s, p)
    for (const [k, mesh] of this.cells) {
      const [r, c] = k.split('_').map(Number)
      mesh.setVisible(visible({ r, c }))
      const letter = passiveHint(s, { r, c })
      const old = this.hints.get(k)
      if (letter && !old) this.hints.set(k, this.world.addPlane(c, WALL_H + 0.02, r, 0.8, 0.8, this.letterTexture(letter)).setLighting(false).setTransparent())
      else if (!letter && old) { this.world.remove(old); this.hints.delete(k) }
    }
    if (!this.heroLocked) this.place(this.hero, s.player.pos, true)

    const seen = new Set<string>()
    const occupied = new Set<string>()
    for (const m of d.monsters) {
      if (!m.alive) continue
      seen.add(m.id); occupied.add(key(m.pos))
      let v = this.actors.get(m.id)
      if (!v) {
        v = this.addView(`monsters/${monsters[m.kind].image}`, m.pos)
        v.monster = m
        v.level = this.add.text(0, 0, String(m.level), {
          fontFamily: PIXEL_FONT, fontSize: `${8 * computeZoom(this.scale.width)}px`, color: '#bfa561', backgroundColor: '#000000eb', padding: { x: 3, y: 0 },
        }).setDepth(2)
        this.actors.set(m.id, v)
      }
      this.place(v, m.pos, visible(m.pos))
    }
    for (const n of d.npcs) {
      seen.add(n.id)
      const v = this.actors.get(n.id) ?? this.addView(`npcs/${n.type}`, n.pos)
      this.actors.set(n.id, v)
      this.place(v, n.pos, visible(n.pos))
    }
    for (const [id, v] of this.actors) if (!seen.has(id)) { this.drop(v); this.actors.delete(id) }

    const seenItems = new Set<string>()
    for (const [cell, itemId] of Object.entries(d.items)) {
      const id = `${cell}:${itemId}`
      const [r, c] = cell.split('_').map(Number)
      seenItems.add(id)
      const v = this.items.get(id) ?? this.addView(itemKey(itemId), { r, c }, false)
      this.items.set(id, v)
      this.place(v, { r, c }, visible({ r, c }) && !occupied.has(cell))
    }
    for (const [id, v] of this.items) if (!seenItems.has(id)) { this.drop(v); this.items.delete(id) }

    const sel = s.selection
    const pos = sel && (sel.kind === 'monster' ? d.monsters.find((m) => m.id === sel.id && m.alive) : d.npcs.find((n) => n.id === sel.id))?.pos
    this.selection.setVisible(!!pos)
    if (pos) this.selection.setPosition(pos.c, 0.03, pos.r).setTint(sel.kind === 'npc' ? COLORS.selectNpc : 0xe02020)
  }

  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((done) => { this.tweens.add({ ...config, onComplete: () => done(), onStop: () => done() }) })
  }

  private animateHero(config: Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets'>) {
    const hero = this.hero
    this.heroLocked = true
    void this.gate.hold(this.tween({ ...config, targets: hero.body }).then(() => {
      if (hero !== this.hero) return // rebuilt meanwhile (portal)
      this.heroLocked = false
      this.sync()
    }))
  }

  /** World3D tints only multiply, so a hit is a red blink rather than the 2D view's white fill. */
  private flash(body: Billboard): Promise<void> {
    body.setTint(0xff3030)
    return new Promise((done) => this.time.delayedCall(100, () => { if (body.world) body.setTint(0xffffff); done() }))
  }

  private die(id: string) {
    const v = this.actors.get(id)
    const kind = v?.monster?.kind
    if (v && kind) {
      this.actors.delete(id)
      v.level?.destroy()
      const death = `monsters/${monsters[kind].image}_death`
      if (this.anims.exists(death)) v.body.play(death)
      const fade = { a: 1 }
      v.body.setTransparent()
      void this.tween({ targets: fade, a: 0, delay: 500, duration: 300, onUpdate: () => { if (v.body.world) v.body.setAlpha(fade.a) } })
        .then(() => { if (v.body.world) this.drop(v) })
    }
    this.sync()
  }

  private floatText(at: Billboard, text: string, color: string, big = false) {
    const px = computeZoom(this.scale.width)
    const p = this.toScreen(at.x, STRETCH, at.z)
    const t = this.add.text(p.x, p.y, text, { fontFamily: PIXEL_FONT, fontSize: `${(big ? 14 : 10) * px}px`, color, stroke: '#000000', strokeThickness: 2 * px })
      .setOrigin(0.5, 1).setDepth(3)
    void this.tween({ targets: t, y: p.y - 12 * px, alpha: 0, duration: 600, ease: 'Quad.easeOut' }).then(() => t.destroy())
  }

  /** One texture per theme (so walls and floors batch): floors, wall roofs and the shared wall face. */
  private themeAtlas(theme: Theme): string {
    const name = `spike:${theme}`
    if (this.textures.exists(name)) return name
    const names = [...FLOORS, 'face', ...WALL_SUFFIXES.map((x) => `top${x}`)]
    const tex = this.textures.createCanvas(name, CELL * names.length, CELL)!
    const ctx = tex.getContext()
    ctx.imageSmoothingEnabled = false
    const src = (image: string) => this.textures.get(terrainKey(theme, image)).getSourceImage() as HTMLImageElement
    names.forEach((n, i) => {
      const x = i * CELL + 1
      if (n === 'face') ctx.drawImage(src('solid_s'), 0, FACE_ROW, TILE, TILE - FACE_ROW, x, 1, TILE, TILE - FACE_ROW)
      else if (!n.startsWith('top')) ctx.drawImage(src(n), x, 1, TILE, TILE)
      else {
        const suffix = n.slice(3)
        const roof = suffix.replace('s', '')
        ctx.drawImage(src(`solid${roof === '_' ? '' : roof}`), x, 1, TILE, TILE)
        // The drawn roof ends at FACE_ROW; move its lip to the real edge of the 3D roof.
        if (suffix.includes('s')) ctx.drawImage(src(`solid${suffix}`), 0, FACE_ROW - LIP, TILE, LIP, x, 1 + TILE - LIP, TILE, LIP)
      }
      const h = n === 'face' ? TILE - FACE_ROW : TILE
      // Repeat the edge pixels into the gutter, or thin dark seams show between tiles.
      ctx.drawImage(tex.canvas, x, 1, TILE, 1, x, 0, TILE, 1)
      ctx.drawImage(tex.canvas, x, h, TILE, 1, x, h + 1, TILE, 1)
      ctx.drawImage(tex.canvas, x, 0, 1, CELL, x - 1, 0, 1, CELL)
      ctx.drawImage(tex.canvas, x + TILE - 1, 0, 1, CELL, x + TILE, 0, 1, CELL)
      tex.add(n, 0, x, 1, TILE, h)
    })
    tex.refresh()
    return name
  }

  private makeSharedTextures() {
    if (this.textures.exists('spike:blob')) return
    const blob = this.textures.createCanvas('spike:blob', 16, 16)!
    blob.getContext().fillStyle = 'rgba(0,0,0,0.45)'
    blob.getContext().arc(8, 8, 8, 0, Math.PI * 2)
    blob.getContext().fill()
    blob.refresh()
    const select = this.textures.createCanvas('spike:select', TILE, TILE)!
    select.getContext().strokeStyle = '#ffffff'
    select.getContext().strokeRect(0.5, 0.5, TILE - 1, TILE - 1)
    select.refresh()
  }

  private letterTexture(letter: string): string {
    const name = `spike:hint:${letter}`
    if (this.textures.exists(name)) return name
    const tex = this.textures.createCanvas(name, 32, 32)!
    const ctx = tex.getContext()
    ctx.font = `26px ${PIXEL_FONT}`
    ctx.fillStyle = '#bfa561'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(letter, 16, 16)
    tex.refresh()
    return name
  }
}
