import * as Phaser from 'phaser'
import { passiveHint } from '../../core/state'
import { key } from '../../core/types'
import type { Dungeon, GameState, Pos, Tile } from '../../core/types'
import { terrains } from '../../data'
import { PIXEL_FONT, PORTAL_KEY, terrainKey } from '../scenes/BootScene'
import { TILE } from '../zoom'

/** Fogged cells (beyond the map edge) drawn around the map so the view never shows black. */
const FOG_PAD = 40
const FOG_KEY = 'terrains/Fog'
const FOG_TINT = 0x808080 // multiply → 50% brightness
const HINT_COLOR = '#bfa561'

export const DEPTH = { fog: 0, map: 1, hint: 2, entity: 10 } as const

/** True when the cell is outside the map or still covered by fog. */
export function isFogged(s: GameState, p: Pos): boolean {
  const row = s.dungeon.tiles[p.r]
  if (!row || row[p.c] === undefined) return true
  return s.fogEnabled && !s.discovered.has(key(p))
}

/** Floor, walls, wall decorations and portal, plus the animated fog and passive hint letters. */
export class MapLayer {
  private cells = new Map<string, Phaser.GameObjects.Image[]>()
  private hints: Phaser.GameObjects.Text[] = []
  private fog?: Phaser.GameObjects.TileSprite

  constructor(private scene: Phaser.Scene) {}

  build(d: Dungeon): void {
    this.clear()
    const rows = d.tiles.length
    const cols = Math.max(0, ...d.tiles.map((r) => r.length))
    this.fog = this.scene.add
      .tileSprite(-FOG_PAD * TILE, -FOG_PAD * TILE, (cols + 2 * FOG_PAD) * TILE, (rows + 2 * FOG_PAD) * TILE, FOG_KEY)
      .setOrigin(0)
      .setTint(FOG_TINT)
      .setDepth(DEPTH.fog)
    this.fog.anims.play(FOG_KEY)
    d.tiles.forEach((row, r) => row.forEach((tile, c) => this.cells.set(key({ r, c }), this.buildCell(d, r, c, tile))))
  }

  updateFog(s: GameState): void {
    for (const [k, imgs] of this.cells) {
      const [r, c] = k.split('_').map(Number)
      const visible = !isFogged(s, { r, c })
      for (const img of imgs) img.setVisible(visible)
    }
    for (const t of this.hints) t.destroy()
    this.hints = []
    s.dungeon.tiles.forEach((row, r) => row.forEach((_t, c) => {
      const letter = passiveHint(s, { r, c })
      if (!letter) return
      this.hints.push(this.scene.add
        .text(c * TILE + TILE / 2, r * TILE + TILE / 2, letter, { fontFamily: PIXEL_FONT, fontSize: '16px', color: HINT_COLOR })
        .setOrigin(0.5)
        .setDepth(DEPTH.hint))
    }))
  }

  private buildCell(d: Dungeon, r: number, c: number, tile: Tile): Phaser.GameObjects.Image[] {
    const x = c * TILE
    const y = r * TILE
    const theme = d.theme
    const img = (k: string, ix = x, iy = y) => this.scene.add.image(ix, iy, k).setOrigin(0).setDepth(DEPTH.map)
    if (tile === 'P') {
      // Portal (24×24) centred over a plain floor tile.
      return [img(terrainKey(theme, terrains[0].image)), img(PORTAL_KEY, x + TILE / 2, y + TILE / 2).setOrigin(0.5)]
    }
    const ws = d.wallSprites[key({ r, c })]
    const out = [img(terrainKey(theme, terrains[tile].image + (ws?.imageWall ?? '')))]
    if (!ws) return out
    for (const dir of ['e', 'w'] as const) {
      if (!ws.diagonalClass.includes(dir)) continue
      const name = ws.diagonalClass.includes('n') ? `n${dir}` : dir
      const diag = img(terrainKey(theme, `solid_diagonal_${name}`))
      if (dir === 'e') diag.setPosition(x + TILE, y).setOrigin(1, 0)
      out.push(diag)
    }
    if (ws.dotClass) {
      const dot = img(terrainKey(theme, 'solid_dot_n'))
      if (ws.dotClass.includes('e')) dot.setPosition(x + TILE, y).setOrigin(1, 0)
      out.push(dot)
    }
    return out
  }

  private clear(): void {
    for (const imgs of this.cells.values()) for (const img of imgs) img.destroy()
    this.cells.clear()
    for (const t of this.hints) t.destroy()
    this.hints = []
    this.fog?.destroy()
    this.fog = undefined
  }
}
