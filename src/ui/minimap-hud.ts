import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import { h, onTap } from './dom'
import { deviceScale, drawMinimap } from './panels/minimap'

/** Max side of the corner map's square frame, as a share of the viewport width / height. */
export const MINIMAP_HUD_MAX = { width: 0.34, height: 0.22 } as const
/** Width kept free for the target card: 8 left + 200 card + 8 gap + 28 map frame + 10 right + 2 spare. */
const TARGET_CARD_RESERVE = 256
const MIN_WIDTH = 64
/** Upper bound in CSS px per cell, so small maps don't blow up. */
const MAX_CELL_CSS = 6

/** Square CSS px box (inside the frame) the corner map may use in a `vw`×`vh` viewport. */
export function minimapHudBox(vw: number, vh: number): { width: number; height: number } {
  const side = Math.floor(Math.max(MIN_WIDTH, Math.min(vw * MINIMAP_HUD_MAX.width, vh * MINIMAP_HUD_MAX.height, vw - TARGET_CARD_RESERVE)))
  return { width: side, height: side }
}

/** Device px per cell so a cols×rows map fits the box: at least 2, at most MAX_CELL_CSS CSS px. */
export function minimapHudCellPx(box: { width: number; height: number }, cols: number, rows: number, dpr: number): number {
  const fit = Math.floor(Math.min((box.width * dpr) / Math.max(1, cols), (box.height * dpr) / Math.max(1, rows)))
  return Math.max(2, Math.min(MAX_CELL_CSS * dpr, fit))
}

/** Always-visible map in a fixed square frame, top-right; tap it to open the full map sheet. */
export function mountMinimapHud(root: HTMLElement, ctrl: Controller, bus: Bus, onOpen: () => void, signal?: AbortSignal): HTMLElement {
  const canvas = h('canvas', { class: 'minimap' }) as HTMLCanvasElement
  const el = h('button', { class: 'minimap-hud ui-control', type: 'button', 'aria-label': 'Open map' }, canvas)
  onTap(el, onOpen)

  const refresh = () => {
    const s = ctrl.getState()
    const rows = s.dungeon.tiles.length
    const cols = s.dungeon.tiles[0]?.length ?? 0
    const dpr = deviceScale()
    const box = minimapHudBox(window.innerWidth, window.innerHeight)
    el.style.width = `${box.width}px`
    el.style.height = `${box.height}px`
    drawMinimap(canvas, s, minimapHudCellPx(box, cols, rows, dpr), dpr)
  }
  bus.on('stateChanged', refresh)
  window.addEventListener('resize', refresh, { signal })
  refresh()
  root.append(el)
  return el
}
