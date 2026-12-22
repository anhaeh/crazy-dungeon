import { isDesktopPointer } from '../ui/dom'

/** Source tile size in pixels. */
export const TILE = 20

/** Tiles that fit in the width of the view, on touch devices and with the desktop HUD (25% further away). */
export const TILES_ACROSS = 8
export const DESKTOP_TILES_ACROSS = 10

export const tilesAcross = (): number =>
  typeof window !== 'undefined' && isDesktopPointer() ? DESKTOP_TILES_ACROSS : TILES_ACROSS

/** Integer camera zoom so the view is roughly `tilesAcross` tiles wide. */
export function computeZoom(viewWidth: number): number {
  return Math.max(1, Math.floor(viewWidth / (tilesAcross() * TILE)))
}
