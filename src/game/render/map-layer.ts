import * as Phaser from 'phaser'
import { passiveHint } from '../../core/state'
import { key } from '../../core/types'
import type { Dungeon, GameState, Pos, Tile } from '../../core/types'
import { terrains } from '../../data'
import { PIXEL_FONT, PORTAL_KEY, terrainKey } from '../scenes/BootScene'
import { TILE } from '../zoom'
import { coveringWalls, DEPTH, floorShadows, isFogged, shadowVisible, WALL_H, wallDepth, wallPieces } from './relief'

/** Fogged cells (beyond the map edge) drawn around the map so the view never shows black. */
const FOG_PAD = 40
const FOG_KEY = 'terrains/Fog'
const FOG_TINT = 0x808080 // multiply → 50% brightness
const HINT_COLOR = '#bfa561'

const CAP_ALPHA = 0.45 // wall strip in front of something
const SHADOW_ALPHA = 0.35
const SHADOW_NORTH = 4
const SHADOW_WEST = 3

interface FloorShadow { rect: Phaser.GameObjects.Rectangle; floor: Pos; wall: Pos }

/** Floor with contact shadows, raised walls, wall decorations and portal, plus the animated fog and passive hint letters. */
export class MapLayer {
  private cells = new Map<string, Phaser.GameObjects.Image[]>()
  private shadows: FloorShadow[] = []
  private caps = new Map<string, Phaser.GameObjects.Image>() // wall cell key -> strip over the cell to the north
  private hints = new Map<string, Phaser.GameObjects.Text>() // cell key -> letter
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
    const covering = coveringWalls(s)
    for (const [k, cap] of this.caps) cap.setAlpha(covering.has(k) ? CAP_ALPHA : 1)
    for (const [k, objs] of this.cells) {
      const [r, c] = k.split('_').map(Number)
      const visible = !isFogged(s, { r, c })
      for (const o of objs) o.setVisible(visible)
    }
    for (const { rect, floor, wall } of this.shadows) rect.setVisible(shadowVisible(s, floor, wall))
    const wanted = new Map<string, string>()
    s.dungeon.tiles.forEach((row, r) => row.forEach((_t, c) => {
      const letter = passiveHint(s, { r, c })
      if (letter) wanted.set(key({ r, c }), letter)
    }))
    for (const [k, t] of this.hints) if (!wanted.has(k)) { t.destroy(); this.hints.delete(k) }
    for (const [k, letter] of wanted) {
      const existing = this.hints.get(k)
      if (existing) { existing.setText(letter); continue }
      const [r, c] = k.split('_').map(Number)
      this.hints.set(k, this.scene.add
        .text(c * TILE + TILE / 2, r * TILE + TILE / 2, letter, { fontFamily: PIXEL_FONT, fontSize: '16px', color: HINT_COLOR })
        .setOrigin(0.5)
        .setDepth(DEPTH.hint))
    }
  }

  private buildCell(d: Dungeon, r: number, c: number, tile: Tile): Phaser.GameObjects.Image[] {
    if (tile === 1) return this.buildWall(d, r, c)
    const x = c * TILE
    const y = r * TILE
    // The image fills the tile (some sources aren't 20×20, e.g. Portal is 24×24).
    const texture = tile === 'P' ? PORTAL_KEY : terrainKey(d.theme, terrains[tile].image)
    const shade = (wall: Pos, w: number, h: number, dy = 0) => this.shadows.push({
      rect: this.scene.add.rectangle(x, y + dy, w, h, 0x000000, SHADOW_ALPHA).setOrigin(0).setDepth(DEPTH.shadow),
      floor: { r, c }, wall,
    })
    const { north, west } = floorShadows(d.tiles, { r, c })
    if (north) shade({ r: r - 1, c }, TILE, SHADOW_NORTH)
    if (west) shade({ r, c: c - 1 }, SHADOW_WEST, north ? TILE - SHADOW_NORTH : TILE, north ? SHADOW_NORTH : 0)
    return [this.scene.add.image(x, y, texture).setOrigin(0).setDisplaySize(TILE, TILE).setDepth(DEPTH.map)]
  }

  private buildWall(d: Dungeon, r: number, c: number): Phaser.GameObjects.Image[] {
    const x = c * TILE
    const y = r * TILE
    const ws = d.wallSprites[key({ r, c })]
    const img = (name: string, dy: number) =>
      this.scene.add.image(x, y + dy, terrainKey(d.theme, name)).setOrigin(0).setDepth(wallDepth(r))
    const suffix = ws?.imageWall ?? ''
    const out = wallPieces(suffix.includes('s')).map((p) => {
      const piece = img(terrains[1].image + suffix, p.dy).setCrop(0, p.srcY, TILE, p.srcH)
      if (p.cap) this.caps.set(key({ r, c }), piece)
      return piece
    })
    if (!ws) return out
    // Decorations sit on the roof, so they rise with it.
    const deco = (name: string, right: boolean) => {
      const o = img(name, -WALL_H)
      if (right) o.setX(x + TILE).setOrigin(1, 0)
      out.push(o)
    }
    for (const dir of ['e', 'w'] as const) {
      if (!ws.diagonalClass.includes(dir)) continue
      deco(`solid_diagonal_${ws.diagonalClass.includes('n') ? `n${dir}` : dir}`, dir === 'e')
    }
    if (ws.dotClass) deco('solid_dot_n', ws.dotClass.includes('e'))
    return out
  }

  private clear(): void {
    for (const objs of this.cells.values()) for (const o of objs) o.destroy()
    this.cells.clear()
    this.caps.clear()
    for (const { rect } of this.shadows) rect.destroy()
    this.shadows = []
    for (const t of this.hints.values()) t.destroy()
    this.hints.clear()
    this.fog?.destroy()
    this.fog = undefined
  }
}
