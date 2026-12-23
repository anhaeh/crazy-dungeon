import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { ATTACK_FRAME, ATTACK_MS, ATTACKERS, DEATH_MS, DIERS, dirTo, HeroPose, SKILL_SHEETS, WALK_COLS, WALK_FRAME_PX, WALK_ROWS, WALKERS } from '../../src/game/render/hero-pose'
import type { Moves } from '../../src/game/render/hero-pose'

function setup(can: Moves = { walks: true, attacks: true, dies: true, strikes: ['fury_attack'], casts: ['heal'] }) {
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

  it('strikes with a skill that has its own animation, else with the plain attack', () => {
    const { pose, keys, complete } = setup()
    pose.attack('left', 'fury_attack')
    complete('heroes/paladin_fury_attack/left')
    pose.attack('up', 'explosion')
    expect(keys()).toEqual(['heroes/paladin_fury_attack/left', 'heroes/paladin_walk/left/stand', 'heroes/paladin_attack/up'])
  })

  it('casts facing front and then looks where it did before', () => {
    const { pose, keys, complete } = setup()
    pose.face('right')
    pose.cast('heal')
    complete('heroes/paladin_heal')
    pose.cast('drain_life')
    expect(keys()).toEqual(['heroes/paladin_walk/right/stand', 'heroes/paladin_heal', 'heroes/paladin_walk/right/stand'])
  })

  it('stays down once dead', () => {
    const { pose, keys, complete } = setup()
    pose.attack('left')
    pose.die()
    complete('heroes/paladin_attack/left')
    pose.face('up')
    pose.idle()
    expect(keys()).toEqual(['heroes/paladin_attack/left', 'heroes/paladin_death'])
  })

  it('never plays walk, attack or death animations for a hero without sheets', () => {
    const { pose, keys } = setup({ walks: false, attacks: false, dies: false, strikes: [], casts: [] })
    pose.cast('heal')
    pose.die()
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

  it.each(DIERS)('%s has every death frame', async (id) => {
    const { width, height } = await sharp(`public/assets/heroes/${id}_death.png`).metadata()
    expect([width, height]).toEqual([DEATH_MS.length * ATTACK_FRAME.frameWidth, ATTACK_FRAME.frameHeight])
  })

  it.each(SKILL_SHEETS)('$hero has every $skill frame', async ({ hero, skill, ms, turns }) => {
    const { width, height } = await sharp(`public/assets/heroes/${hero}_${skill}.png`).metadata()
    expect([width, height]).toEqual([ms.length * ATTACK_FRAME.frameWidth, (turns ? WALK_ROWS.length : 1) * ATTACK_FRAME.frameHeight])
  })

  it.each(WALKERS)('%s has a walk frame for every direction and column', async (id) => {
    const { width, height } = await sharp(`public/assets/heroes/${id}_walk.png`).metadata()
    expect([width, height]).toEqual([WALK_COLS * WALK_FRAME_PX, WALK_ROWS.length * WALK_FRAME_PX])
  })
})
