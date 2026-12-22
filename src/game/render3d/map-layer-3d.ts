import * as Phaser from 'phaser'
import { passiveHint } from '../../core/state'
import { key } from '../../core/types'
import type { Dungeon, GameState, Theme, WallSprite } from '../../core/types'
import { fogDistance, isFogged } from '../render/relief'
import { dungeonSkin, FLOOR_SKINS, WALL_SUFFIXES, WALL_VARIANTS } from '../render/skin'
import type { FloorSkin } from '../render/skin'
import { PORTAL_KEY, terrainKey } from '../scenes/BootScene'
import { TILE } from '../zoom'
import { inLineWithFloor, LETTER_OUTLINES, roofKey, WALL_H } from './geometry'

type Mesh = Phaser.GameObjects.Mesh3D

/** Tint of a cell by its distance to the undiscovered ones (0 is hidden): 40%, 70% and full brightness. */
const EDGE_TINTS = [0x000000, 0x666666, 0xb3b3b3, 0xffffff]
const HINT_COLOR = 0xf0c868 // the 2D view's gold, brighter to make up for the shading
const HINT_Y = WALL_H + 0.02 // over the walls, so none hides it
/** Solid upright letters, turned a little so the side away from the light shows. */
const HINT = { width: 0.465, height: 0.675, depth: 0.195, turn: -0.35 } as const
/** In the wall art, rows from here down are the south face; the rows just above are the roof's lip. */
const FACE_ROW = 12
const LIP = 4
const ROOFS = WALL_SUFFIXES.flatMap((imageWall) => ['', 'e', 'w', 'ew'].map((dotClass) => ({ imageWall, dotClass, diagonalClass: '' })))
const CELL = TILE + 2 // atlas cells keep a 1 px gutter
const ATLAS_COLS = 24
const ATLAS_ROWS = Math.ceil((FLOOR_SKINS.length + WALL_VARIANTS * (1 + ROOFS.length)) / ATLAS_COLS)

const floorFrame = (f: FloorSkin) => `${f.sheet}:${f.frame}`
const roofFrame = (variant: number, ws?: WallSprite) => `${variant}:${roofKey(ws)}`
const faceFrame = (variant: number) => `${variant}:face`

/** Floors, walls and portal; passive hint letters float above. Fogged cells are hidden, which leaves room for the stars. */
export class MapLayer3D {
  private cells = new Map<string, Mesh>()
  private hints = new Map<string, Mesh>()

  constructor(private scene: Phaser.Scene, private world: Phaser.GameObjects.World3D) {}

  /** Expects an empty world: the scene clears it, as it also holds the entities. */
  build(d: Dungeon): void {
    this.cells.clear()
    this.hints.clear()
    const atlas = this.themeAtlas(d.theme)
    const skin = dungeonSkin(d)
    d.tiles.forEach((row, r) => row.forEach((_tile, c) => {
      const at = key({ r, c })
      const floor = skin.floors.get(at)
      const wall = skin.walls.get(at)
      const mesh = floor ? this.world.addPlane(c, 0, r, 1, 1, atlas, floorFrame(floor))
        : wall === undefined ? this.world.addPlane(c, 0, r, 1, 1, PORTAL_KEY).setLighting(false)
        : this.world.addBox(c, WALL_H / 2, r, 1, WALL_H, 1, atlas, [roofFrame(wall, d.wallSprites[at]), roofFrame(wall), faceFrame(wall)])
      this.cells.set(at, mesh)
    }))
  }

  updateFog(s: GameState): void {
    for (const [k, mesh] of this.cells) {
      const [r, c] = k.split('_').map(Number)
      const visible = !isFogged(s, { r, c })
      mesh.setVisible(visible)
      if (visible && s.dungeon.tiles[r][c] !== 'P') { // the portal stands out even at the edge
        const tint = EDGE_TINTS[fogDistance(s, { r, c }, EDGE_TINTS.length - 1)]
        if (mesh.tint !== tint) mesh.setTint(tint)
      }
      const letter = passiveHint(s, { r, c })
      const old = this.hints.get(k)
      if (letter && !old) this.hints.set(k, this.addLetter(letter, r, c)) // a hero only ever hints one letter
      else if (!letter && old) { this.world.remove(old); this.hints.delete(k) }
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
      add(faceFrame(v), TILE - FACE_ROW, (x, y) => copy('walls', wall('_s'), x, y - FACE_ROW, FACE_ROW, TILE - FACE_ROW))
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
    tex.refresh()
    return name
  }

  private addLetter(letter: string, r: number, c: number): Mesh {
    const name = `hint:${letter}`
    const geometry = this.world.getGeometry(name) ?? this.world.createExtrude(name, LETTER_OUTLINES[letter], 1)
    return this.world.addMesh(c, HINT_Y, r + inLineWithFloor(HINT_Y), geometry)
      .setScale(HINT.width, HINT.height, HINT.depth).setRotation(0, HINT.turn, 0).setTint(HINT_COLOR)
  }
}
