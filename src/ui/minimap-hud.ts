import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import { DESKTOP_QUERY, h, isDesktopPointer, onTap } from './dom'
import { deviceScale, drawMinimap } from './panels/minimap'

/** Max side of the corner map's square frame, as a share of the viewport width / height. */
export const MINIMAP_HUD_MAX = { width: 0.34, height: 0.22 } as const
/** Width kept free for the target card: 8 left + 200 card + 8 gap + 28 map frame + 10 right + 2 spare. */
const TARGET_CARD_RESERVE = 256
const MIN_WIDTH = 64
/** Upper bound in CSS px per cell, so small maps don't blow up. */
const MAX_CELL_CSS = 6
/** Mobile frame: 12 px border-image + 2 px padding on each side. Counted by tests/ui/minimap-hud.test.ts. */
const MOBILE_FRAME_CHROME = 28
/** Desktop ornamental frame (`desktop/minimap-frame.png`, 300×270) is this much of the mobile outer size. */
export const DESKTOP_MINIMAP_SCALE = 0.8
/** Transparent window of that frame, in art pixels. Padding is derived from these so the map sits in the hole. */
const DESKTOP_FRAME = { width: 300, height: 270, left: 45, right: 43, top: 42, bottom: 41 } as const

export interface DesktopMinimapFrame {
  width: number
  height: number
  pad: { top: number; right: number; bottom: number; left: number }
  inner: { width: number; height: number }
}

/** Outer frame for the corner map on a keyboard-and-mouse viewport: ~20% smaller than the portrait frame, same art aspect. */
export function desktopMinimapFrame(vw: number, vh: number): DesktopMinimapFrame {
  const mobile = minimapHudBox(vw, vh)
  const width = Math.max(96, Math.round((mobile.width + MOBILE_FRAME_CHROME) * DESKTOP_MINIMAP_SCALE))
  const height = Math.round(width * DESKTOP_FRAME.height / DESKTOP_FRAME.width)
  const pad = {
    left: Math.round(width * DESKTOP_FRAME.left / DESKTOP_FRAME.width),
    right: Math.round(width * DESKTOP_FRAME.right / DESKTOP_FRAME.width),
    top: Math.round(width * DESKTOP_FRAME.top / DESKTOP_FRAME.width),
    bottom: Math.round(width * DESKTOP_FRAME.bottom / DESKTOP_FRAME.width),
  }
  return {
    width,
    height,
    pad,
    inner: { width: Math.max(1, width - pad.left - pad.right), height: Math.max(1, height - pad.top - pad.bottom) },
  }
}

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
    const desktop = isDesktopPointer()
    if (desktop) {
      const frame = desktopMinimapFrame(window.innerWidth, window.innerHeight)
      el.style.width = `${frame.width}px`
      el.style.height = `${frame.height}px`
      // Px, not %, because percentage padding is a fraction of the viewport, not of this frame.
      el.style.padding = `${frame.pad.top}px ${frame.pad.right}px ${frame.pad.bottom}px ${frame.pad.left}px`
      root.style.setProperty('--minimap-w', `${frame.width}px`)
      root.style.setProperty('--minimap-h', `${frame.height}px`)
      drawMinimap(canvas, s, minimapHudCellPx(frame.inner, cols, rows, dpr), dpr)
    } else {
      const box = minimapHudBox(window.innerWidth, window.innerHeight)
      el.style.width = `${box.width}px`
      el.style.height = `${box.height}px`
      el.style.padding = ''
      root.style.removeProperty('--minimap-w')
      root.style.removeProperty('--minimap-h')
      drawMinimap(canvas, s, minimapHudCellPx(box, cols, rows, dpr), dpr)
    }
  }
  bus.on('stateChanged', refresh)
  window.addEventListener('resize', refresh, { signal })
  const desktopMq = typeof window.matchMedia === 'function' ? window.matchMedia(DESKTOP_QUERY) : null
  desktopMq?.addEventListener?.('change', refresh, signal ? { signal } : undefined)
  refresh()
  root.append(el)
  return el
}
