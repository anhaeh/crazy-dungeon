import type { GameState } from '../../core/types'
import { key } from '../../core/types'
import { h } from '../dom'
import { openSheet, type PanelDeps } from './sheet'

export const MINIMAP_COLORS = { player: '#fff', portal: '#3c3', wall: '#2a2a2a', floor: '#888' } as const

/** CSS px per cell so the map fills the available width: clamp(floor(width / cols), 2, 8). */
export function minimapCellSize(availableWidth: number, cols: number): number {
  return Math.min(8, Math.max(2, Math.floor(availableWidth / Math.max(1, cols))))
}

/** Color of a cell on the map, or null while it's undiscovered. */
export function cellColor(s: GameState, r: number, c: number): string | null {
  const tile = s.dungeon.tiles[r]?.[c]
  if (tile === undefined) return null
  if (s.player.pos.r === r && s.player.pos.c === c) return MINIMAP_COLORS.player
  if (s.fogEnabled && !s.discovered.has(key({ r, c }))) return null
  if (tile === 'P') return MINIMAP_COLORS.portal
  return tile === 1 ? MINIMAP_COLORS.wall : MINIMAP_COLORS.floor
}

/** Map of the discovered cells: a <canvas> sized to fit the sheet, drawn at device resolution. */
export function openMinimap(deps: PanelDeps): void {
  const s = deps.ctrl.getState()
  const rows = s.dungeon.tiles.length
  const cols = s.dungeon.tiles[0]?.length ?? 0
  const canvas = h('canvas', { class: 'minimap' }) as HTMLCanvasElement
  const wrap = h('div', { class: 'minimap-wrap' }, canvas)
  openSheet(deps.root, 'Map', wrap)
  // Measure once mounted: the wrap's content width is what the map may use.
  const pad = parseFloat(getComputedStyle(wrap).paddingLeft) + parseFloat(getComputedStyle(wrap).paddingRight) || 0
  const cell = minimapCellSize(wrap.clientWidth - pad, cols)
  const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1))
  const px = cell * dpr
  canvas.width = cols * px
  canvas.height = rows * px
  canvas.style.width = `${cols * cell}px`
  canvas.style.height = `${rows * cell}px`
  const g = canvas.getContext('2d')
  if (!g) return
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const color = cellColor(s, r, c)
      if (!color) continue
      g.fillStyle = color
      g.fillRect(c * px, r * px, px, px)
    }
  }
}
