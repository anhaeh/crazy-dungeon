import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { heroes } from '../../src/data'
import { MARKER_FRAME, MARKER_FRAMES, MARKER_SHEET, markerStart, MARKERS } from '../../src/game/render/markers'

describe('markers', () => {
  it('has one for what every hero senses', () => {
    for (const h of Object.values(heroes)) expect(MARKERS).toContain(h.passiveSkills[0].marker)
  })
  it('matches the size of the sheet', () => {
    const png = readFileSync(`public/assets/${MARKER_SHEET}.png`)
    expect([png.readUInt32BE(16), png.readUInt32BE(20)])
      .toEqual([MARKER_FRAME.frameWidth * MARKER_FRAMES, MARKER_FRAME.frameHeight * MARKERS.length])
  })
  it('starts neighbours on different frames', () => {
    const at = (r: number, c: number) => markerStart({ r, c })
    expect(new Set([at(4, 4), at(4, 5), at(5, 4), at(5, 5)]).size).toBeGreaterThan(2)
    expect(at(4, 4)).not.toBe(at(4, 5))
    expect(at(4, 4)).not.toBe(at(5, 4))
  })
})
