import * as Phaser from 'phaser'
import { passiveHint } from '../../core/state'
import { key } from '../../core/types'
import type { Dungeon, GameState, Theme } from '../../core/types'
import { terrains } from '../../data'
import { isFogged } from '../render/map-layer'
import { PIXEL_FONT, PORTAL_KEY, terrainKey } from '../scenes/BootScene'
import { TILE } from '../zoom'
import { inLineWithFloor, roofKey, WALL_H } from './geometry'

type Mesh = Phaser.GameObjects.Mesh3D

const FOG_KEY = 'terrains/Fog'
const FOG_TINT = 0x808080
const FOG_PAD = 40 // tiles of fog around the map, so the view never shows black
const FOG_TILES = 96 / TILE // the fog image keeps the scale of the terrain
const HINT_Y = WALL_H + 0.02 // over the walls, so none hides it
const HINT_COLOR = '#bfa561'
/** In the wall art, rows from here down are the south face; the rows just above are the roof's lip. */
const FACE_ROW = 12
const LIP = 4
const WALL_SIDES = ['', '_e', '_es', '_esw', '_ew', '_n', '_ne', '_nes', '_nesw', '_new', '_ns', '_nsw', '_nw', '_s', '_sw', '_w']
const ROOFS = WALL_SIDES.flatMap((imageWall) => ['', 'e', 'w', 'ew'].map((dotClass) => ({ imageWall, dotClass, diagonalClass: '' })))
const FLOORS = ['base', 'base_a', 'base_b']
const CELL = TILE + 2 // atlas cells keep a 1 px gutter

/** Floors, walls and portal, over an animated plane of fog; passive hint letters float above. */
export class MapLayer3D {
  private cells = new Map<string, Mesh>()
  private hints = new Map<string, Mesh>()
  private fog?: Mesh

  constructor(private scene: Phaser.Scene, private world: Phaser.GameObjects.World3D) {}

  /** Expects an empty world: the scene clears it, as it also holds the entities. */
  build(d: Dungeon): void {
    this.cells.clear()
    this.hints.clear()
    const rows = d.tiles.length
    const cols = Math.max(0, ...d.tiles.map((r) => r.length))
    const [w, h] = [cols + 2 * FOG_PAD, rows + 2 * FOG_PAD]
    this.fog = this.world.addPlane((cols - 1) / 2, -0.01, (rows - 1) / 2, w, h, FOG_KEY, 0)
      .setTextureRepeat(w / FOG_TILES, h / FOG_TILES).setTint(FOG_TINT).setLighting(false).setCastShadow(false)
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
      mesh.setVisible(!isFogged(s, { r, c }))
      const letter = passiveHint(s, { r, c })
      const old = this.hints.get(k)
      if (letter && old) old.setTexture(this.letterTexture(letter))
      else if (letter) {
        this.hints.set(k, this.world.addPlane(c, HINT_Y, r + inLineWithFloor(HINT_Y), 0.8, 0.8, this.letterTexture(letter)).setLighting(false).setTransparent())
      } else if (old) { this.world.remove(old); this.hints.delete(k) }
    }
  }

  /** Steps the fog animation; `time` in ms. */
  update(time: number): void {
    const frames = this.scene.anims.get(FOG_KEY)!.frames
    let t = time % frames.reduce((sum, f) => sum + f.duration, 0)
    const now = frames.find((f) => (t -= f.duration) < 0) ?? frames[0]
    if (this.fog && this.fog.frame !== now.frame) this.fog.setFrame(now.frame)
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

  private letterTexture(letter: string): string {
    const name = `world3d:hint:${letter}`
    if (this.scene.textures.exists(name)) return name
    const tex = this.scene.textures.createCanvas(name, 32, 32)!
    const ctx = tex.getContext()
    ctx.font = `26px ${PIXEL_FONT}`
    ctx.fillStyle = HINT_COLOR
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(letter, 16, 16)
    tex.refresh()
    return name
  }
}
