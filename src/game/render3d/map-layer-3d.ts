import * as Phaser from 'phaser'
import { passiveHint } from '../../core/state'
import { key } from '../../core/types'
import type { Dungeon, GameState, Theme } from '../../core/types'
import { terrains } from '../../data'
import { fogDistance, isFogged } from '../render/relief'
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
const WALL_SIDES = ['', '_e', '_es', '_esw', '_ew', '_n', '_ne', '_nes', '_nesw', '_new', '_ns', '_nsw', '_nw', '_s', '_sw', '_w']
const ROOFS = WALL_SIDES.flatMap((imageWall) => ['', 'e', 'w', 'ew'].map((dotClass) => ({ imageWall, dotClass, diagonalClass: '' })))
const FLOORS = ['base', 'base_a', 'base_b']
const CELL = TILE + 2 // atlas cells keep a 1 px gutter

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
    d.tiles.forEach((row, r) => row.forEach((tile, c) => {
      const mesh = tile === 'P' ? this.world.addPlane(c, 0, r, 1, 1, PORTAL_KEY).setLighting(false)
        : terrains[tile].available ? this.world.addPlane(c, 0, r, 1, 1, atlas, terrains[tile].image)
        : this.world.addBox(c, WALL_H / 2, r, 1, WALL_H, 1, atlas, [roofKey(d.wallSprites[key({ r, c })]), roofKey(), 'face'])
      this.cells.set(key({ r, c }), mesh)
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

  /** One texture per theme (so walls and floors batch): floors, the shared wall face and every roof. */
  private themeAtlas(theme: Theme): string {
    const name = `world3d:${theme}`
    if (this.scene.textures.exists(name)) return name
    const src = (image: string) => this.scene.textures.get(terrainKey(theme, image)).getSourceImage() as HTMLImageElement
    const tex = this.scene.textures.createCanvas(name, CELL * (FLOORS.length + 1 + ROOFS.length), CELL)!
    const ctx = tex.getContext()
    ctx.imageSmoothingEnabled = false
    let x = 1
    const add = (frame: string, h: number, draw: () => void) => {
      draw()
      // Repeat the edge pixels into the gutter, or thin dark seams show between tiles.
      ctx.drawImage(tex.canvas, x, 1, TILE, 1, x, 0, TILE, 1)
      ctx.drawImage(tex.canvas, x, h, TILE, 1, x, h + 1, TILE, 1)
      ctx.drawImage(tex.canvas, x, 0, 1, CELL, x - 1, 0, 1, CELL)
      ctx.drawImage(tex.canvas, x + TILE - 1, 0, 1, CELL, x + TILE, 0, 1, CELL)
      tex.add(frame, 0, x, 1, TILE, h)
      x += CELL
    }
    for (const f of FLOORS) add(f, TILE, () => ctx.drawImage(src(f), x, 1, TILE, TILE))
    const faceH = TILE - FACE_ROW
    add('face', faceH, () => ctx.drawImage(src('solid_s'), 0, FACE_ROW, TILE, faceH, x, 1, TILE, faceH))
    const dot = src('solid_dot_n')
    for (const ws of ROOFS) {
      add(roofKey(ws), TILE, () => {
        const flat = ws.imageWall.replace('s', '')
        ctx.drawImage(src(`solid${flat === '_' ? '' : flat}`), x, 1, TILE, TILE)
        // The drawn roof ends at FACE_ROW; move its lip to the real edge of the 3D roof.
        if (ws.imageWall.includes('s')) ctx.drawImage(src(`solid${ws.imageWall}`), 0, FACE_ROW - LIP, TILE, LIP, x, 1 + TILE - LIP, TILE, LIP)
        if (ws.dotClass.includes('w')) ctx.drawImage(dot, x, 1)
        if (ws.dotClass.includes('e')) ctx.drawImage(dot, x + TILE - dot.width, 1)
      })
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
