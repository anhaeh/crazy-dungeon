import type { Marker, Pos } from '../../core/types'

/** Animated pins over the fogged cells where a hero's passive senses something. Drawn by `tools/gen-markers.mjs`. */
export const MARKERS: readonly Marker[] = ['monster', 'npc', 'exit'] // rows of the sheet
export const MARKER_SHEET = 'ui/markers'
export const MARKER_FRAME = { frameWidth: 18, frameHeight: 27 } as const
export const MARKER_FRAMES = 8
export const MARKER_MS = 130 // per frame

export const markerAnim = (marker: Marker) => `marker:${marker}`

/** Neighbouring markers start on different frames, so they don't bob in step. */
export const markerStart = ({ r, c }: Pos) => (r * 3 + c * 5) % MARKER_FRAMES
