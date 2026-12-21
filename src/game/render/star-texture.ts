import type * as Phaser from 'phaser'

const KEY = 'stars'
/** Every frame has this size, so all the stars share one emitter and keep the scale of the terrain. */
export const STAR_PX = 9

/** Shape (how far the arms reach, in px), colours of core and arms, and how often it comes up. */
const STARS = [
  { arm: 0, core: '#ffffff', glow: '', weight: 5 },
  { arm: 0, core: '#8fa8ff', glow: '', weight: 6 },
  { arm: 0, core: '#4a5cc8', glow: '', weight: 5 },
  { arm: 1, core: '#c8d4ff', glow: '#3c4cb0', weight: 2 },
  { arm: 1, core: '#ff7a5c', glow: '#7a2016', weight: 1 },
  { arm: 1, core: '#e08cff', glow: '#6a2a90', weight: 1 },
  { arm: 3, core: '#ffffff', glow: '#5a8cd8', weight: 1 },
]

/** Frame names, each repeated by its weight: picking one at random gives the right mix. */
export const STAR_FRAMES = STARS.flatMap((s, i) => Array<string>(s.weight).fill(`star${i}`))

/** Draws the stars' texture the first time; returns its key. */
export function starTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(KEY)) return KEY
  const tex = scene.textures.createCanvas(KEY, STAR_PX * STARS.length, STAR_PX)!
  const ctx = tex.getContext()
  const mid = (STAR_PX - 1) / 2
  STARS.forEach(({ arm, core, glow }, i) => {
    const x = i * STAR_PX
    if (arm) {
      ctx.fillStyle = glow
      ctx.fillRect(x + mid - arm, mid, 2 * arm + 1, 1)
      ctx.fillRect(x + mid, mid - arm, 1, 2 * arm + 1)
    }
    ctx.fillStyle = core
    if (arm > 1) { // the big ones have a bright cross inside
      ctx.fillRect(x + mid - 1, mid, 3, 1)
      ctx.fillRect(x + mid, mid - 1, 1, 3)
    } else ctx.fillRect(x + mid, mid, 1, 1)
    tex.add(`star${i}`, 0, x, 0, STAR_PX, STAR_PX)
  })
  tex.refresh()
  return KEY
}
