import * as Phaser from 'phaser'
import { passiveHint } from '../../core/state'
import { key } from '../../core/types'
import type { Dungeon, GameState, Marker, Pos, Theme, WallSprite } from '../../core/types'
import { MARKER_SHEET, markerAnim, markerStart } from '../render/markers'
import { FACE_H, fogDistance, isFogged, raisedFacePieces } from '../render/relief'
import { dungeonSkin, FLOOR_SKINS, WALL_SUFFIXES, WALL_VARIANTS } from '../render/skin'
import type { FloorSkin } from '../render/skin'
import { propRef } from '../render/voxel-models'
import { CAVE_MODEL, FOUNTAIN_FX, PORTAL_KEY, STAIRS_UP_MODEL, terrainKey } from '../scenes/BootScene'
import { TILE } from '../zoom'
import { FACE_ROW, inLineWithFloor, roofKey, STRETCH, WALL_H, wallCutout, wallFaces } from './geometry'
import { addVoxels } from './voxel-mesh'

type Mesh = Phaser.GameObjects.Mesh3D

/** Tint of a cell by its distance to the undiscovered ones (0 is hidden): 40%, 70% and full brightness. */
const EDGE_TINTS = [0x000000, 0x666666, 0xb3b3b3, 0xffffff]
/** The same for the props already searched, at half their brightness. */
const SEARCHED_TINTS = [0x000000, 0x333333, 0x595959, 0x808080]
const MARKER_Y = WALL_H + 0.02 // over the walls, so none hides it
const MARKER_DZ = 0.35 // its light falls on the near half of the cell, and the pin over the middle
const CUTOUT_FADE_MS = 55 // exponential smoothing constant (~150 ms to settle)
const LIP = 4 // rows of the wall art just above the face: the edge of the roof
const ROOFS = WALL_SUFFIXES.flatMap((imageWall) => ['', 'e', 'w', 'ew'].map((dotClass) => ({ imageWall, dotClass, diagonalClass: '' })))
const CELL = TILE + 2 // atlas cells keep a 1 px gutter
const ATLAS_COLS = 24
const ATLAS_ROWS = Math.ceil((FLOOR_SKINS.length + WALL_VARIANTS * (1 + ROOFS.length) + 1) / ATLAS_COLS)

const floorFrame = (f: FloorSkin) => `${f.sheet}:${f.frame}`
const roofFrame = (variant: number, ws?: WallSprite) => `${variant}:${roofKey(ws)}`
const faceFrame = (variant: number) => `${variant}:face`
/** Left empty in the atlas: the 3D view leaves out see-through pixels. */
const NO_FACE = 'none'

/** Floors, walls, props and portal; the markers of the passive skill float above. Fogged cells are hidden, which leaves room for the stars. */
export class MapLayer3D {
  private cells = new Map<string, (Mesh | Phaser.GameObjects.Billboard3D)[]>() // the floor or wall, then any voxels/fx
  private markers = new Map<string, Phaser.GameObjects.Billboard3D>()
  private wallAlpha = new Map<string, number>() // walls currently below full opacity
  private targetAlpha = new Map<string, number>() // desired cutout alphas for the hero's cell
  private cutoutReady = false // snaps on first updateFog after build() so spawns don't pop

  constructor(private scene: Phaser.Scene, private world: Phaser.GameObjects.World3D) {}

  /** Expects an empty world: the scene clears it, as it also holds the entities. */
  build(d: Dungeon): void {
    this.cells.clear()
    this.markers.clear()
    this.wallAlpha.clear()
    this.targetAlpha.clear()
    this.cutoutReady = false
    const atlas = this.themeAtlas(d.theme)
    const skin = dungeonSkin(d)
    d.tiles.forEach((row, r) => row.forEach((tile, c) => {
      const at = key({ r, c })
      const floor = skin.floors.get(at)
      const wall = skin.walls.get(at)
      const mesh = floor ? this.world.addPlane(c, 0, r, 1, 1, atlas, floorFrame(floor))
        : wall === undefined ? this.world.addPlane(c, 0, r, 1, 1, PORTAL_KEY).setLighting(false)
        : this.addWall(d, atlas, wall, { r, c })
      const parts: (Mesh | Phaser.GameObjects.Billboard3D)[] = [mesh]
      if (tile === 'C') parts.push(...addVoxels(this.world, this.scene.textures, CAVE_MODEL, c, r))
      if (tile === 'U') parts.push(...addVoxels(this.world, this.scene.textures, STAIRS_UP_MODEL, c, r))
      const prop = d.props[at]
      if (prop) parts.push(...addVoxels(this.world, this.scene.textures, propRef(d.theme, prop), c, r))
      if (prop === 'fountain_nw') {
        const fx = this.world.addBillboard(c + 0.5, 0.08, r + 1.35, FOUNTAIN_FX, 0)
          .setSizeToFrame(1 / TILE).setScale(1, STRETCH, 1).setLighting(false).setTransparent()
        fx.play(FOUNTAIN_FX)
        parts.push(fx)
      }
      this.cells.set(at, parts)
    }))
  }

  private addWall(d: Dungeon, atlas: string, variant: number, at: Pos): Mesh {
    const faces = wallFaces(d.tiles, at)
    const face = (shown: boolean) => (shown ? faceFrame(variant) : NO_FACE)
    // Right, left, top, bottom, front and back. The camera never sees the last one.
    return this.world.addBox(at.c, WALL_H / 2, at.r, 1, WALL_H, 1, atlas, [
      face(faces.right), face(faces.left), roofFrame(variant, d.wallSprites[key(at)]), roofFrame(variant),
      face(faces.front), faceFrame(variant),
    ])
  }

  /** The parts of the prop of a cell. */
  prop(at: Pos): Mesh[] { return (this.cells.get(key(at))?.slice(1) ?? []) as Mesh[] }

  updateFog(s: GameState): void {
    for (const [k, meshes] of this.cells) {
      const [r, c] = k.split('_').map(Number)
      const tile = s.dungeon.tiles[r]?.[c]
      if (tile === undefined) continue
      const visible = !isFogged(s, { r, c })
      for (const mesh of meshes) mesh.setVisible(visible)
      if (visible && tile !== 'P') { // stairs down stand out even at the edge
        const light = fogDistance(s, { r, c }, EDGE_TINTS.length - 1)
        const propTints = s.searched.get(k) === null ? SEARCHED_TINTS : EDGE_TINTS
        meshes.forEach((mesh, i) => {
          if (!('tint' in mesh)) return
          const tint = (i && tile !== 'C' && tile !== 'U' ? propTints : EDGE_TINTS)[light]
          if (mesh.tint !== tint) mesh.setTint(tint)
        })
      }
      const marker = passiveHint(s, { r, c })
      const old = this.markers.get(k)
      if (marker && !old) this.markers.set(k, this.addMarker(marker, { r, c })) // a hero only senses one kind
      else if (!marker && old) { old.destroy(); this.markers.delete(k) }
    }
    this.targetAlpha = wallCutout(s.dungeon.tiles, s.player.pos)
    if (!this.cutoutReady) {
      this.cutoutReady = true
      for (const [k, alpha] of this.targetAlpha) {
        this.wallAlpha.set(k, alpha)
        this.cells.get(k)?.[0].setAlpha(alpha)
      }
    }
  }

  /** Smoothly fades walls in and out of the hero's cutout zone. */
  update(delta: number): void {
    if (!this.wallAlpha.size && !this.targetAlpha.size) return
    const step = 1 - Math.exp(-delta / CUTOUT_FADE_MS)
    const keys = new Set([...this.wallAlpha.keys(), ...this.targetAlpha.keys()])
    for (const k of keys) {
      const mesh = this.cells.get(k)?.[0]
      if (!mesh) { this.wallAlpha.delete(k); continue }
      const target = this.targetAlpha.get(k) ?? 1
      const cur = this.wallAlpha.get(k) ?? 1
      if (Math.abs(target - cur) < 0.01) {
        if (cur !== target) mesh.setAlpha(target)
        if (target === 1) this.wallAlpha.delete(k)
        else this.wallAlpha.set(k, target)
        continue
      }
      const next = cur + (target - cur) * step
      this.wallAlpha.set(k, next)
      mesh.setAlpha(next)
    }
  }

  /** One texture per theme (so walls and floors batch): every floor, and the face and roofs of each wall variant. */
  private themeAtlas(theme: Theme): string {
    const name = `world3d:${theme}`
    if (this.scene.textures.exists(name)) return name
    const src = (image: string) => this.scene.textures.get(terrainKey(theme, image)).getSourceImage() as HTMLImageElement
    const tex = this.scene.textures.createCanvas(name, CELL * ATLAS_COLS, CELL * ATLAS_ROWS)!
    const ctx = tex.getContext()
    ctx.imageSmoothingEnabled = false
    let cell = 0
    const add = (frame: string, h: number, draw: (x: number, y: number) => void) => {
      const x = (cell % ATLAS_COLS) * CELL + 1
      const y = Math.floor(cell / ATLAS_COLS) * CELL + 1
      // Shifted copies underneath fill the gutter with the edge pixels, or thin dark seams show between tiles.
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 0]]) draw(x + dx, y + dy)
      tex.add(frame, 0, x, y, TILE, h)
      cell++
    }
    /** Copies `h` rows of a sheet's tile, starting `from` rows down. */
    const copy = (sheet: string, frame: number, x: number, y: number, from = 0, h = TILE) => {
      const img = src(sheet)
      const cols = img.width / TILE
      ctx.drawImage(img, (frame % cols) * TILE, Math.floor(frame / cols) * TILE + from, TILE, h, x, y + from, TILE, h)
    }
    for (const f of FLOOR_SKINS) add(floorFrame(f), TILE, (x, y) => copy(f.sheet, f.frame, x, y))
    const dot = src('solid_dot_n')
    for (let v = 0; v < WALL_VARIANTS; v++) {
      const wall = (suffix: string) => v * WALL_SUFFIXES.length + WALL_SUFFIXES.indexOf(suffix)
      add(faceFrame(v), FACE_H, (x, y) => {
        // Same composition as the 2D raise: repeat the first rows of the face, then the whole face.
        let dy = 0
        for (const p of raisedFacePieces()) {
          copy('walls', wall('_s'), x, y + dy - p.srcY, p.srcY, p.srcH)
          dy += p.srcH
        }
      })
      for (const ws of ROOFS) {
        const flat = ws.imageWall.replace('s', '')
        add(roofFrame(v, ws), TILE, (x, y) => {
          copy('walls', wall(flat === '_' ? '' : flat), x, y)
          // The drawn roof ends at FACE_ROW; move its lip to the real edge of the 3D roof.
          if (ws.imageWall.includes('s')) copy('walls', wall(ws.imageWall), x, y + TILE - FACE_ROW, FACE_ROW - LIP, LIP)
          if (ws.dotClass.includes('w')) ctx.drawImage(dot, x, y)
          if (ws.dotClass.includes('e')) ctx.drawImage(dot, x + TILE - dot.width, y)
        })
      }
    }
    add(NO_FACE, TILE, () => {})
    tex.refresh()
    return name
  }

  private addMarker(marker: Marker, at: Pos): Phaser.GameObjects.Billboard3D {
    const pin = this.world.addBillboard(at.c, MARKER_Y, at.r + MARKER_DZ + inLineWithFloor(MARKER_Y), MARKER_SHEET, 0)
    pin.setSizeToFrame(1 / TILE).setScale(1, STRETCH, 1).setLighting(false)
    pin.play({ key: markerAnim(marker), startFrame: markerStart(at) })
    return pin
  }
}
