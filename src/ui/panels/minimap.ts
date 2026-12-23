import { searchable } from '../../core/rules/props'
import type { GameState } from '../../core/types'
import { key } from '../../core/types'
import { h } from '../dom'
import { openSheet, type PanelDeps } from './sheet'

export const MINIMAP_COLORS = { player: '#fff', portal: '#3c3', portalUp: '#e8b848', wall: '#2a2a2a', floor: '#888', prop: '#5a5a5a' } as const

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
  if (tile === 'C' || tile === 'U') return MINIMAP_COLORS.portalUp
  if (tile === 1) return MINIMAP_COLORS.wall
  return searchable(s, key({ r, c })) ? MINIMAP_COLORS.prop : MINIMAP_COLORS.floor
}

/** Device-pixel ratio rounded to an integer ≥ 1, so cells stay crisp. */
export function deviceScale(): number {
  return Math.max(1, Math.round(window.devicePixelRatio || 1))
}

/**
 * Paints the map on `canvas` at `cellPx` device pixels per cell and sizes its CSS box to
 * `cellPx / dpr` CSS px per cell. Undiscovered cells stay transparent.
 */
export function drawMinimap(canvas: HTMLCanvasElement, s: GameState, cellPx: number, dpr: number): void {
  const rows = s.dungeon.tiles.length
  const cols = s.dungeon.tiles[0]?.length ?? 0
  canvas.width = cols * cellPx
  canvas.height = rows * cellPx
  canvas.style.width = `${(cols * cellPx) / dpr}px`
  canvas.style.height = `${(rows * cellPx) / dpr}px`
  const g = canvas.getContext('2d')
  if (!g) return
  g.clearRect(0, 0, canvas.width, canvas.height)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const color = cellColor(s, r, c)
      if (!color) continue
      g.fillStyle = color
      g.fillRect(c * cellPx, r * cellPx, cellPx, cellPx)
    }
  }
  // Player: white cell inside a dark ring, so it stands out against the gray floor at small sizes.
  const { r, c } = s.player.pos
  const ring = Math.max(1, Math.round(cellPx / 3))
  g.fillStyle = '#000'
  g.fillRect(c * cellPx - ring, r * cellPx - ring, cellPx + 2 * ring, cellPx + 2 * ring)
  g.fillStyle = MINIMAP_COLORS.player
  g.fillRect(c * cellPx, r * cellPx, cellPx, cellPx)
}

/** Map of the discovered cells: a <canvas> sized to fit the sheet, drawn at device resolution. */
export function openMinimap(deps: PanelDeps): void {
  const s = deps.ctrl.getState()
  const cols = s.dungeon.tiles[0]?.length ?? 0
  const canvas = h('canvas', { class: 'minimap' }) as HTMLCanvasElement
  const wrap = h('div', { class: 'minimap-wrap' }, canvas)
  openSheet(deps.root, 'Map', wrap)
  // Measure once mounted: the wrap's content width is what the map may use.
  const pad = parseFloat(getComputedStyle(wrap).paddingLeft) + parseFloat(getComputedStyle(wrap).paddingRight) || 0
  const cell = minimapCellSize(wrap.clientWidth - pad, cols)
  const dpr = deviceScale()
  drawMinimap(canvas, s, cell * dpr, dpr)
}
