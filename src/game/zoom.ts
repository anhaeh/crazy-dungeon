/** Source tile size in pixels. */
export const TILE = 20

/** Integer camera zoom so the view is roughly 160 world px wide. */
export function computeZoom(viewWidth: number): number {
  return Math.max(1, Math.floor(viewWidth / 160))
}
