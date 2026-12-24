import * as Phaser from 'phaser'
import type { Dir } from '../../core/types'
import { items } from '../../data'
import { CHEST_HALO, CHEST_IMAGE, CHEST_SPARKLES, SPARKLES_FRAME, SPARKLES_FRAMES, SPARKLES_MS } from '../render/chest'
import type { ModelRef } from '../render/voxel-models'
import {
  ATTACK_FRAME, ATTACK_MS, attackAnim, ATTACKERS, attackSheet, DEATH_MS, deathSheet, DIERS, SKILL_SHEETS, skillAnim, skillSheet,
  MOVE_MS, WALK_COLS, WALK_FRAME_PX, WALK_POSES, WALK_ROWS, walkAnim, WALKERS, walkSheet,
} from '../render/hero-pose'
import type { WalkPose } from '../render/hero-pose'
import { MARKER_FRAME, MARKER_FRAMES, MARKER_MS, MARKER_SHEET, markerAnim, MARKERS } from '../render/markers'
import { TILE } from '../zoom'
import { MONSTER_ATTACKS, monsterAttackAnim, monsterAttackFrame, monsterAttackSheet, TURN_ROWS, turnAnim, turnSheet } from '../render/monster-pose'

export interface SheetInfo {
  url: string; frameWidth: number; frameHeight: number
  frames: number; frameRate: number; durations: number[]
}

export const THEMES = ['cave', 'crypt', 'plateau', 'inferno', 'swamp', 'village'] as const
/** Tiles in frames of `TILE` px; see `render/skin.ts` for which frame is what. */
const THEME_SHEETS = ['floors', 'walls', 'motifs']
const THEME_IMAGES = ['props', 'solid_dot_n', 'solid_diagonal_e', 'solid_diagonal_w', 'solid_diagonal_ne', 'solid_diagonal_nw']

/** Texture key of a themed terrain image, e.g. `cave/walls`. */
export const terrainKey = (theme: string, image: string) => `${theme}/${image}`
export const itemKey = (id: string) => `item:${id}`
export const PORTAL_KEY = 'portal'
/** 3D voxel cave entrance (Adventure Mode village exterior); rendered over the floor. */
export const CAVE_VOXEL_KEY = 'terrains/cave_voxel'
export const CAVE_MODEL: ModelRef = { sheet: CAVE_VOXEL_KEY, row: 0 }
/** 3D voxel stairs climbing up against a wall (Adventure Mode floor 1 → village, floor 2+ → previous floor). */
export const STAIRS_UP_VOXEL_KEY = 'terrains/stairs_up_voxel'
export const STAIRS_UP_MODEL: ModelRef = { sheet: STAIRS_UP_VOXEL_KEY, row: 0 }
/** Animated water plume & ripples played over the 2×2 village fountain. */
export const FOUNTAIN_FX = 'village/fountain_fx'
export const FOUNTAIN_FX_FRAME = { frameWidth: 40, frameHeight: 40 } as const
const FOUNTAIN_FX_FRAMES = 10
const FOUNTAIN_FX_MS = 110
export const PIXEL_FONT = 'PixelFont'
/** Part of a move spent on the stepping frame; the standing one takes the rest. */
const STEP_SHARE = 0.6

/** Manifest entries rendered by Phaser; `ui/*` sheets belong to the DOM screens (shown as GIFs). */
function gameSheets(manifest: Record<string, SheetInfo>): Record<string, SheetInfo> {
  return Object.fromEntries(Object.entries(manifest).filter(([k]) => !k.startsWith('ui/')))
}

const isMonsterLoop = (key: string) => key.startsWith('monsters/') && !key.endsWith('_death')

/** Game event emitted once every asset is loaded and every animation exists. */
export const ASSETS_READY = 'assets-ready'

/** Loads every texture and builds sprite animations, then emits `ASSETS_READY` on the game. */
export class BootScene extends Phaser.Scene {
  constructor() { super('boot') }

  preload() {
    this.load.setPath('assets/')
    for (const theme of THEMES) {
      for (const img of THEME_SHEETS)
        this.load.spritesheet(terrainKey(theme, img), `terrains/${theme}/${img}.png`, { frameWidth: TILE, frameHeight: TILE })
      for (const img of THEME_IMAGES) this.load.image(terrainKey(theme, img), `terrains/${theme}/${img}.png`)
    }
    this.load.image(PORTAL_KEY, 'terrains/Portal.png')
    this.load.image(CAVE_VOXEL_KEY, 'terrains/cave_voxel.png')
    this.load.image(STAIRS_UP_VOXEL_KEY, 'terrains/stairs_up_voxel.png')
    this.load.spritesheet(FOUNTAIN_FX, 'terrains/village/fountain_fx.png', FOUNTAIN_FX_FRAME)
    for (const image of [CHEST_IMAGE, CHEST_HALO]) this.load.image(image, `${image}.png`)
    this.load.spritesheet(CHEST_SPARKLES, `${CHEST_SPARKLES}.png`, SPARKLES_FRAME)
    this.load.spritesheet(MARKER_SHEET, `${MARKER_SHEET}.png`, MARKER_FRAME)
    for (const [id, def] of Object.entries(items)) this.load.image(itemKey(id), `items/${def.image}`)
    for (const id of WALKERS)
      this.load.spritesheet(walkSheet(`heroes/${id}`), `heroes/${id}_walk.png`, { frameWidth: WALK_FRAME_PX, frameHeight: WALK_FRAME_PX })
    for (const id of ATTACKERS) this.load.spritesheet(attackSheet(`heroes/${id}`), `heroes/${id}_attack.png`, ATTACK_FRAME)
    for (const id of DIERS) this.load.spritesheet(deathSheet(`heroes/${id}`), `heroes/${id}_death.png`, ATTACK_FRAME)
    for (const { hero, skill } of SKILL_SHEETS) this.load.spritesheet(skillSheet(`heroes/${hero}`, skill), `heroes/${hero}_${skill}.png`, ATTACK_FRAME)
    this.load.font(PIXEL_FONT, 'font/OpenSansPXBold.ttf', 'truetype')
    this.load.json('manifest', 'sprites/manifest.json')
    this.load.once('filecomplete-json-manifest', (_k: string, _t: string, manifest: Record<string, SheetInfo>) => {
      for (const [key, s] of Object.entries(gameSheets(manifest))) {
        const size = { frameWidth: s.frameWidth, frameHeight: s.frameHeight }
        this.load.spritesheet(key, s.url.replace(/^assets\//, ''), size)
        if (isMonsterLoop(key)) this.load.spritesheet(turnSheet(key), `${turnSheet(key)}.png`, size)
      }
      for (const { image } of MONSTER_ATTACKS) {
        const key = monsterAttackSheet(`monsters/${image}`)
        this.load.spritesheet(key, `${key}.png`, monsterAttackFrame(manifest[`monsters/${image}`]))
      }
    })
  }

  create() {
    const manifest = this.cache.json.get('manifest') as Record<string, SheetInfo>
    for (const [key, s] of Object.entries(gameSheets(manifest))) {
      this.anims.create({
        key,
        frameRate: s.frameRate, // per-frame durations below take precedence
        frames: s.durations.map((duration, frame) => ({ key, frame, duration })),
        repeat: key.endsWith('_death') ? 0 : -1,
      })
      if (isMonsterLoop(key)) this.createTurning(turnSheet(key), s.durations, (dir) => turnAnim(key, dir), TURN_ROWS, -1)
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
    for (const { image, ms } of MONSTER_ATTACKS)
      this.createTurning(monsterAttackSheet(`monsters/${image}`), ms, (dir) => monsterAttackAnim(`monsters/${image}`, dir))
    MARKERS.forEach((marker, row) => this.anims.create({
      key: markerAnim(marker),
      frames: Array.from({ length: MARKER_FRAMES }, (_, col) => ({ key: MARKER_SHEET, frame: row * MARKER_FRAMES + col, duration: MARKER_MS })),
      repeat: -1,
    }))
    this.anims.create({
      key: CHEST_SPARKLES,
      frames: Array.from({ length: SPARKLES_FRAMES }, (_, frame) => ({ key: CHEST_SPARKLES, frame, duration: SPARKLES_MS })),
      repeat: -1,
    })
    this.anims.create({
      key: FOUNTAIN_FX,
      frames: Array.from({ length: FOUNTAIN_FX_FRAMES }, (_, frame) => ({ key: FOUNTAIN_FX, frame, duration: FOUNTAIN_FX_MS })),
      repeat: -1,
    })
    this.game.events.emit(ASSETS_READY)
  }

  /** One animation per direction from a sheet with a row for each and a column per `ms`. */
  private createTurning(key: string, ms: readonly number[], animKey: (dir: Dir) => string, rows = WALK_ROWS, repeat = 0) {
    rows.forEach((dir, row) => this.anims.create({
      key: animKey(dir),
      frames: ms.map((duration, col) => ({ key, frame: row * ms.length + col, duration })),
      repeat,
    }))
  }

  /** One animation per direction and pose; each step ends on the standing frame. */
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
