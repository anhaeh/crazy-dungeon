import * as Phaser from 'phaser'
import { passiveHint } from '../../core/state'
import { key } from '../../core/types'
import type { Dungeon, GameState, Marker, Pos, Tile } from '../../core/types'
import { CAVE_MODEL, FOUNTAIN_FX, PORTAL_KEY, STAIRS_UP_MODEL, terrainKey } from '../scenes/BootScene'
import { TILE } from '../zoom'
import { MARKER_SHEET, markerAnim, markerStart } from './markers'
import { coveringWalls, DEPTH, floorShadows, isFogged, rowDepth, shadowVisible, WALL_H, wallDepth, wallPieces } from './relief'
import { dungeonSkin, WALL_SUFFIXES } from './skin'
import type { Skin } from './skin'
import { propRef, voxelTexture } from './voxel-models'

/** Darkens the props that have already been searched. */
const SEARCHED_TINT = 0x808080
const MARKER_LIFT = 1 // px from the bottom of the cell

const CAP_ALPHA = 0.45 // wall strip in front of something
const SHADOW_ALPHA = 0.35
const SHADOW_NORTH = 4
const SHADOW_WEST = 3

/** Soft oval where a prop meets the floor. */
const PROP_SHADOW = { w: 20, h: 9, lift: 5, alpha: 0.35 } as const

type Piece = Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse | Phaser.GameObjects.Sprite

interface FloorShadow { rect: Phaser.GameObjects.Rectangle; floor: Pos; wall: Pos }

/** Floor with contact shadows, raised walls, wall decorations, props and portal, plus the markers of the passive skill. Fogged cells are hidden, which shows the stars behind. */
export class MapLayer {
  private cells = new Map<string, Piece[]>()
  private shadows: FloorShadow[] = []
  private caps = new Map<string, Phaser.GameObjects.Image>() // wall cell key -> strip over the cell to the north
  private props = new Map<string, Phaser.GameObjects.Image>()
  private markers = new Map<string, Phaser.GameObjects.Sprite>() // by cell; a hero only senses one kind

  constructor(private scene: Phaser.Scene) {}

  build(d: Dungeon): void {
    this.clear()
    const skin = dungeonSkin(d)
    d.tiles.forEach((row, r) => row.forEach((tile, c) => this.cells.set(key({ r, c }), this.buildCell(d, skin, r, c, tile))))
    for (const [k, id] of Object.entries(d.props)) this.cells.get(k)!.push(...this.buildProp(d, k, id))
  }

  prop(at: Pos): Phaser.GameObjects.Image | undefined { return this.props.get(key(at)) }

  updateFog(s: GameState): void {
    for (const [k, prop] of this.props) if (s.searched.get(k) === null) prop.setTint(SEARCHED_TINT)
    const covering = coveringWalls(s)
    for (const [k, cap] of this.caps) cap.setAlpha(covering.has(k) ? CAP_ALPHA : 1)
    for (const [k, objs] of this.cells) {
      const [r, c] = k.split('_').map(Number)
      const visible = !isFogged(s, { r, c })
      for (const o of objs) o.setVisible(visible)
    }
    for (const { rect, floor, wall } of this.shadows) rect.setVisible(shadowVisible(s, floor, wall))
    s.dungeon.tiles.forEach((row, r) => row.forEach((_t, c) => {
      const k = key({ r, c })
      const marker = passiveHint(s, { r, c })
      const old = this.markers.get(k)
      if (marker && !old) this.markers.set(k, this.addMarker(marker, { r, c }))
      else if (!marker && old) { old.destroy(); this.markers.delete(k) }
    }))
  }

  private addMarker(marker: Marker, at: Pos): Phaser.GameObjects.Sprite {
    return this.scene.add.sprite(at.c * TILE + TILE / 2, (at.r + 1) * TILE - MARKER_LIFT, MARKER_SHEET)
      .setOrigin(0.5, 1).setDepth(DEPTH.marker + at.r / 1000)
      .play({ key: markerAnim(marker), startFrame: markerStart(at) })
  }

  private buildCell(d: Dungeon, skin: Skin, r: number, c: number, tile: Tile): Phaser.GameObjects.Image[] {
    if (tile === 1) return this.buildWall(d, r, c, skin.walls.get(key({ r, c }))!)
    const x = c * TILE
    const y = r * TILE
    // The image fills the tile (some sources aren't 20×20, e.g. Portal is 24×24).
    const floor = skin.floors.get(key({ r, c }))
    const texture = floor ? terrainKey(d.theme, floor.sheet) : PORTAL_KEY
    const shade = (wall: Pos, w: number, h: number, dy = 0) => this.shadows.push({
      rect: this.scene.add.rectangle(x, y + dy, w, h, 0x000000, SHADOW_ALPHA).setOrigin(0).setDepth(DEPTH.shadow),
      floor: { r, c }, wall,
    })
    const { north, west } = floorShadows(d.tiles, { r, c })
    if (north) shade({ r: r - 1, c }, TILE, SHADOW_NORTH)
    if (west) shade({ r, c: c - 1 }, SHADOW_WEST, north ? TILE - SHADOW_NORTH : TILE, north ? SHADOW_NORTH : 0)
    const out: Phaser.GameObjects.Image[] = [
      this.scene.add.image(x, y, texture, floor?.frame).setOrigin(0).setDisplaySize(TILE, TILE).setDepth(DEPTH.map),
    ]
    if (tile === 'C' || tile === 'U') {
      const model = tile === 'C' ? CAVE_MODEL : STAIRS_UP_MODEL
      out.push(this.scene.add.image(x, (r + 1) * TILE, voxelTexture(this.scene.textures, model)).setOrigin(0, 1).setDepth(rowDepth(r)))
    }
    return out
  }

  private buildProp(d: Dungeon, k: string, id: string): Piece[] {
    const [r, c] = k.split('_').map(Number)
    const x = c * TILE
    const foot = (r + 1) * TILE
    const { w, h, lift, alpha } = PROP_SHADOW
    const prop = this.scene.add.image(x, foot, voxelTexture(this.scene.textures, propRef(d.theme, id))).setOrigin(0, 1).setDepth(rowDepth(r))
    this.props.set(k, prop)
    const out: Piece[] = [this.scene.add.ellipse(x + TILE / 2, foot - lift, w, h, 0x000000, alpha).setDepth(DEPTH.shadow), prop]
    if (id === 'fountain_nw') {
      out.push(this.scene.add.sprite((c + 1) * TILE, (r + 2) * TILE, FOUNTAIN_FX).setOrigin(0.5, 1).setDepth(rowDepth(r + 1) + 0.0002).play(FOUNTAIN_FX))
    }
    return out
  }

  private buildWall(d: Dungeon, r: number, c: number, variant: number): Phaser.GameObjects.Image[] {
    const x = c * TILE
    const y = r * TILE
    const ws = d.wallSprites[key({ r, c })]
    const img = (name: string, dy: number, frame?: number) =>
      this.scene.add.image(x, y + dy, terrainKey(d.theme, name), frame).setOrigin(0).setDepth(wallDepth(r))
    const suffix = ws?.imageWall ?? ''
    const frame = variant * WALL_SUFFIXES.length + WALL_SUFFIXES.indexOf(suffix)
    const out = wallPieces(suffix.includes('s')).map((p) => {
      const piece = img('walls', p.dy, frame).setCrop(0, p.srcY, TILE, p.srcH)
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
    this.props.clear()
    this.caps.clear()
    for (const { rect } of this.shadows) rect.destroy()
    this.shadows = []
    for (const m of this.markers.values()) m.destroy()
    this.markers.clear()
  }
}
