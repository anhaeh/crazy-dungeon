import type { GameState } from '../../core/types'
import { key } from '../../core/types'
import { h } from '../dom'
import { openSheet, type PanelDeps } from './sheet'

const CELL = 2 // CSS px per cell
export const MINIMAP_COLORS = { player: '#fff', portal: '#3c3', wall: '#2a2a2a', floor: '#888' } as const

/** Color of a cell on the map, or null while it's undiscovered. */
export function cellColor(s: GameState, r: number, c: number): string | null {
  const tile = s.dungeon.tiles[r]?.[c]
  if (tile === undefined) return null
  if (s.player.pos.r === r && s.player.pos.c === c) return MINIMAP_COLORS.player
  if (s.fogEnabled && !s.discovered.has(key({ r, c }))) return null
  if (tile === 'P') return MINIMAP_COLORS.portal
  return tile === 1 ? MINIMAP_COLORS.wall : MINIMAP_COLORS.floor
}

/** Map of the discovered cells: a <canvas> at 2 CSS px per cell, drawn at device resolution. */
export function openMinimap(deps: PanelDeps): void {
  const s = deps.ctrl.getState()
  const rows = s.dungeon.tiles.length
  const cols = s.dungeon.tiles[0]?.length ?? 0
  const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1))
  const px = CELL * dpr
  const canvas = h('canvas', { class: 'minimap', width: cols * px, height: rows * px }) as HTMLCanvasElement
  canvas.style.width = `${cols * CELL}px`
  canvas.style.height = `${rows * CELL}px`
  const g = canvas.getContext('2d')
  if (g) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const color = cellColor(s, r, c)
        if (!color) continue
        g.fillStyle = color
        g.fillRect(c * px, r * px, px, px)
      }
    }
  }
  openSheet(deps.root, 'Map', h('div', { class: 'minimap-wrap' }, canvas))
}
