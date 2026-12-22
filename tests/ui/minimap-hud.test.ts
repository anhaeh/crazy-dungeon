// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBus } from '../../src/bridge/bus'
import type { Controller } from '../../src/bridge/controller'
import type { GameState } from '../../src/core/types'
import { DESKTOP_MINIMAP_SCALE, MINIMAP_HUD_MAX, desktopMinimapFrame, minimapHudBox, minimapHudCellPx, mountMinimapHud } from '../../src/ui/minimap-hud'
import { setup } from '../core/helpers'

const fakeCtrl = (s: GameState): Controller => ({ dispatch: () => {}, setAnimating: () => {}, clearPending: () => {}, getState: () => s })
type HappyWindow = { happyDOM: { setViewport(v: { width: number; height: number }): void } }
const viewport = (width: number, height: number) => (window as unknown as HappyWindow).happyDOM.setViewport({ width, height })

describe('minimapHudBox / minimapHudCellPx', () => {
  const viewports: [number, number][] = [[320, 568], [360, 740], [390, 844], [430, 932], [768, 1024]]
  const maps: [number, number][] = [[14, 42], [39, 32], [21, 24], [5, 5], [80, 80]]

  it('never uses more than 20% of the viewport, padding included', () => {
    for (const [vw, vh] of viewports) for (const [cols, rows] of maps) for (const dpr of [1, 2, 3]) {
      const cell = minimapHudCellPx(minimapHudBox(vw, vh), cols, rows, dpr) / dpr
      const area = (cols * cell + 28) * (rows * cell + 28) // frame: 12 px border-image + 2 px padding per side
      expect(area / (vw * vh), `${vw}x${vh} ${cols}x${rows} @${dpr}`).toBeLessThanOrEqual(0.2)
    }
  })

  it('leaves room for the target card on narrow screens', () => {
    expect(minimapHudBox(360, 740).width).toBe(104)
    expect(minimapHudBox(390, 844).width).toBe(132)
    expect(minimapHudBox(768, 1024).width).toBe(Math.floor(1024 * MINIMAP_HUD_MAX.height))
  })

  it('desktop frame is about 20% smaller than the portrait frame and keeps the art aspect', () => {
    for (const [vw, vh] of [[1280, 720], [1920, 1080], [2560, 1440]] as const) {
      const mobileOuter = minimapHudBox(vw, vh).width + 28
      const frame = desktopMinimapFrame(vw, vh)
      expect(frame.width).toBe(Math.round(mobileOuter * DESKTOP_MINIMAP_SCALE))
      expect(frame.height).toBe(Math.round(frame.width * 270 / 300))
      expect(frame.inner.width).toBe(frame.width - frame.pad.left - frame.pad.right)
      expect(frame.inner.height).toBe(frame.height - frame.pad.top - frame.pad.bottom)
      expect(frame.inner.width).toBeGreaterThan(64)
      expect(frame.inner.height).toBeGreaterThan(64)
    }
  })

  it('is square', () => {
    const b = minimapHudBox(430, 932)
    expect(b.width).toBe(b.height)
  })

  it('fits the map in device px, at least 2 and at most 6 CSS px per cell', () => {
    expect(minimapHudCellPx({ width: 118, height: 185 }, 39, 32, 3)).toBe(9)
    expect(minimapHudCellPx({ width: 118, height: 185 }, 5, 5, 1)).toBe(6)
    expect(minimapHudCellPx({ width: 10, height: 10 }, 40, 40, 1)).toBe(2)
  })
})

describe('mountMinimapHud', () => {
  let root: HTMLElement
  beforeEach(() => { viewport(390, 844); root = document.createElement('div'); document.body.append(root) })
  afterEach(() => root.remove())

  it('shows the map by default, redraws on stateChanged and opens the full map on tap', () => {
    const s = setup()
    s.dungeon.tiles = Array.from({ length: 20 }, () => Array.from({ length: 30 }, () => 0 as const))
    const bus = createBus()
    let opened = 0
    const el = mountMinimapHud(root, fakeCtrl(s), bus, () => { opened++ })
    const canvas = el.querySelector('canvas')!
    expect(root.contains(el)).toBe(true)
    expect(el.getAttribute('aria-label')).toBe('Open map')
    const w = canvas.width
    expect(w).toBeGreaterThan(0)
    s.dungeon.tiles = Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => 0 as const))
    bus.emit({ type: 'stateChanged' })
    expect(canvas.width).not.toBe(w)
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }))
    expect(opened).toBe(1)
  })
})
