import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { monsters } from '../../src/data'
import { WALK_ROWS } from '../../src/game/render/hero-pose'
import { MONSTER_ATTACKS, monsterAttackFrame, MonsterPose, TURN_ROWS } from '../../src/game/render/monster-pose'

const SHEETS = [...TURN_ROWS.map((d) => `monsters/Goblin_turn/${d}`), ...WALK_ROWS.map((d) => `monsters/Goblin_attack/${d}`)]

function setup(sheets = SHEETS) {
  const keys: string[] = []
  let complete: (anim: { key: string }) => void = () => {}
  const sprite = { play: (c: { key: string }) => keys.push(c.key), on: (_e: string, fn: typeof complete) => { complete = fn } }
  const pose = new MonsterPose({ exists: (k) => sheets.includes(k), get: () => undefined }, sprite, 'monsters/Goblin')
  return { pose, keys, complete: (key: string) => complete({ key }) }
}

describe('MonsterPose', () => {
  it('turns only when the direction changes, and faces down with its own loop', () => {
    const { pose, keys } = setup()
    for (const dir of ['down', 'left', 'left', 'up', 'down'] as const) pose.face(dir)
    expect(keys).toEqual(['monsters/Goblin_turn/left', 'monsters/Goblin_turn/up', 'monsters/Goblin'])
  })

  it('strikes towards the target and keeps looking at it', () => {
    const { pose, keys, complete } = setup()
    pose.attack('left')
    complete('monsters/Goblin_attack/left')
    expect(keys.slice(-2)).toEqual(['monsters/Goblin_attack/left', 'monsters/Goblin_turn/left'])
  })

  it('finishes the attack before turning', () => {
    const { pose, keys, complete } = setup()
    pose.attack('down')
    pose.face('right')
    expect(keys).toEqual(['monsters/Goblin_attack/down'])
    complete('monsters/Goblin_attack/down')
    expect(keys.at(-1)).toBe('monsters/Goblin_turn/right')
  })

  it('stays dead after its death animation', () => {
    const { pose, keys, complete } = setup()
    pose.attack('down')
    complete('monsters/Goblin_death')
    expect(keys).toEqual(['monsters/Goblin_attack/down'])
  })

  it('only turns when it has no attack sheet', () => {
    const { pose, keys } = setup(SHEETS.filter((k) => k.includes('_turn')))
    pose.attack('up')
    pose.face('left')
    expect(keys).toEqual(['monsters/Goblin_turn/up', 'monsters/Goblin_turn/left'])
  })
})

describe('monster sheets', () => {
  const manifest = JSON.parse(readFileSync('public/assets/sprites/manifest.json', 'utf8')) as Record<string, { frameWidth: number; frameHeight: number; frames: number }>

  const images = [...new Set(Object.values(monsters).map((m) => m.image))]

  it('every monster has an attack', () => {
    expect(MONSTER_ATTACKS.map((a) => a.image).sort()).toEqual(images.sort())
  })

  it.each(images)('%s turns with every frame of its own loop', async (image) => {
    const { frameWidth, frameHeight, frames } = manifest[`monsters/${image}`]
    const { width, height } = await sharp(`public/assets/monsters/${image}_turn.png`).metadata()
    expect([width, height]).toEqual([frames * frameWidth, TURN_ROWS.length * frameHeight])
  })

  it.each(MONSTER_ATTACKS)('$image has an attack frame for every direction and moment', async ({ image, ms }) => {
    const { frameWidth, frameHeight } = monsterAttackFrame(manifest[`monsters/${image}`])
    const { width, height } = await sharp(`public/assets/monsters/${image}_attack.png`).metadata()
    expect([width, height]).toEqual([ms.length * frameWidth, WALK_ROWS.length * frameHeight])
  })
})
