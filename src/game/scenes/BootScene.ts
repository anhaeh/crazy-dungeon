import * as Phaser from 'phaser'
import { items } from '../../data'

export interface SheetInfo {
  url: string; frameWidth: number; frameHeight: number
  frames: number; frameRate: number; durations: number[]
}

export const THEMES = ['cave', 'crypt', 'plateau', 'inferno'] as const
const WALL_SUFFIXES = ['', '_e', '_es', '_esw', '_ew', '_n', '_ne', '_nes', '_nesw', '_new', '_ns', '_nsw', '_nw', '_s', '_sw', '_w']
const THEME_IMAGES = [
  'base', 'base_a', 'base_b', 'solid_dot_n',
  'solid_diagonal_e', 'solid_diagonal_w', 'solid_diagonal_ne', 'solid_diagonal_nw',
  ...WALL_SUFFIXES.map((s) => `solid${s}`),
]

/** Texture key of a themed terrain image, e.g. `cave/solid_nes`. */
export const terrainKey = (theme: string, image: string) => `${theme}/${image}`
export const itemKey = (id: string) => `item:${id}`
export const PORTAL_KEY = 'portal'
export const PIXEL_FONT = 'PixelFont'

/** Manifest entries rendered by Phaser; `ui/*` sheets belong to the DOM screens (shown as GIFs). */
function gameSheets(manifest: Record<string, SheetInfo>): Record<string, SheetInfo> {
  return Object.fromEntries(Object.entries(manifest).filter(([k]) => !k.startsWith('ui/')))
}

/** Game event emitted once every asset is loaded and every animation exists. */
export const ASSETS_READY = 'assets-ready'

/** Loads every texture and builds sprite animations, then emits `ASSETS_READY` on the game. */
export class BootScene extends Phaser.Scene {
  constructor() { super('boot') }

  preload() {
    this.load.setPath('assets/')
    for (const theme of THEMES)
      for (const img of THEME_IMAGES) this.load.image(terrainKey(theme, img), `terrains/${theme}/${img}.png`)
    this.load.image(PORTAL_KEY, 'terrains/Portal.png')
    for (const [id, def] of Object.entries(items)) this.load.image(itemKey(id), `items/${def.image}`)
    this.load.font(PIXEL_FONT, 'font/OpenSansPXBold.ttf', 'truetype')
    this.load.json('manifest', 'sprites/manifest.json')
    this.load.once('filecomplete-json-manifest', (_k: string, _t: string, manifest: Record<string, SheetInfo>) => {
      for (const [key, s] of Object.entries(gameSheets(manifest)))
        this.load.spritesheet(key, s.url.replace(/^assets\//, ''), { frameWidth: s.frameWidth, frameHeight: s.frameHeight })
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
    }
    this.game.events.emit(ASSETS_READY)
  }
}
