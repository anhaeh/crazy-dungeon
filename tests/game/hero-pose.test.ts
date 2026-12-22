import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { ATTACK_FRAME, ATTACK_MS, ATTACKERS, dirTo, HeroPose, WALK_COLS, WALK_FRAME_PX, WALK_ROWS, WALKERS } from '../../src/game/render/hero-pose'

function setup(can = { walks: true, attacks: true }) {
  const played: { key: string; startFrame?: number }[] = []
  let complete: (anim: { key: string }) => void = () => {}
  const pose = new HeroPose({ play: (c) => played.push(c), on: (_e, fn) => { complete = fn } }, 'heroes/paladin', can, 4)
  return { pose, keys: () => played.map((c) => c.key), played, complete: (key: string) => complete({ key }) }
}

describe('dirTo', () => {
  it('gives the direction of an adjacent cell', () => {
    const from = { r: 5, c: 5 }
    expect(dirTo(from, { r: 4, c: 5 })).toBe('up')
    expect(dirTo(from, { r: 6, c: 5 })).toBe('down')
    expect(dirTo(from, { r: 5, c: 4 })).toBe('left')
    expect(dirTo(from, { r: 5, c: 6 })).toBe('right')
  })
})

describe('HeroPose', () => {
  it('alternates feet between steps', () => {
    const { pose, keys } = setup()
    pose.step('left')
    pose.step('left')
    pose.step('up')
    expect(keys()).toEqual(['heroes/paladin_walk/left/step0', 'heroes/paladin_walk/left/step1', 'heroes/paladin_walk/up/step0'])
  })

  it('keeps looking where it walked once it stops', () => {
    const { pose, keys } = setup()
    pose.step('right')
    pose.idle()
    expect(keys().at(-1)).toBe('heroes/paladin_walk/right/stand')
  })

  it('resumes the blinking loop from its rest frame when facing down', () => {
    const { pose, played } = setup()
    pose.step('down')
    pose.idle()
    expect(played.at(-1)).toEqual({ key: 'heroes/paladin', startFrame: 4 })
  })

  it('turns only when the direction changes', () => {
    const { pose, keys } = setup()
    pose.face('down')
    pose.face('up')
    pose.face('up')
    expect(keys()).toEqual(['heroes/paladin_walk/up/stand'])
  })

  it('swings towards the target and then keeps looking at it', () => {
    const { pose, keys, complete } = setup()
    expect(pose.attack('left')).toBe(true)
    complete('heroes/paladin_attack/left')
    expect(keys()).toEqual(['heroes/paladin_attack/left', 'heroes/paladin_walk/left/stand'])
  })

  it('ignores the end of other animations', () => {
    const { pose, keys, complete } = setup()
    pose.step('left')
    complete('heroes/paladin_walk/left/step0')
    expect(keys()).toEqual(['heroes/paladin_walk/left/step0'])
  })

  it('never plays walk or attack animations for a hero without sheets', () => {
    const { pose, keys } = setup({ walks: false, attacks: false })
    expect(pose.attack('left')).toBe(false)
    pose.step('left')
    pose.idle()
    pose.face('up')
    expect(keys()).toEqual([])
  })
})

describe('hero sheets', () => {
  it.each(ATTACKERS)('%s has an attack frame for every direction and moment', async (id) => {
    const { width, height } = await sharp(`public/assets/heroes/${id}_attack.png`).metadata()
    expect([width, height]).toEqual([ATTACK_MS.length * ATTACK_FRAME.frameWidth, WALK_ROWS.length * ATTACK_FRAME.frameHeight])
  })

  it.each(WALKERS)('%s has a walk frame for every direction and column', async (id) => {
    const { width, height } = await sharp(`public/assets/heroes/${id}_walk.png`).metadata()
    expect([width, height]).toEqual([WALK_COLS * WALK_FRAME_PX, WALK_ROWS.length * WALK_FRAME_PX])
  })
})
