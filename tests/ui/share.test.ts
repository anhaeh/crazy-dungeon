import { describe, expect, it } from 'vitest'
import { createRng } from '../../src/core/rng'
import { newGame } from '../../src/core/state'
import { items, skills } from '../../src/data'
import { runSummary, whatsappUrl } from '../../src/ui/share'

const LINK = 'Jugá ahora en https://crazydungeons.andreshaehnel.com.ar'

function player() {
  const p = newGame('paladin', createRng(1)).player
  Object.assign(p, { level: 4, exp: 3, nextLevelExp: 17, gold: 320, score: 1540, inventory: ['potion', 'dagger', 'potion', 'key'] })
  p.skills[0].charges = 1
  p.skills[1].charges = 0
  return p
}

describe('runSummary', () => {
  it('lists the run, grouping repeated items, and ends with the game link', () => {
    const p = player()
    const [a, b] = p.skills.map((k) => skills[k.id].name)
    expect(runSummary({ won: false, dungeon: 6, player: p })).toBe([
      '⚔️ Crazy Dungeons - You died', 'Class: Paladin', 'Level: 4 (EXP 3/17)', 'Dungeon: 6', 'Gold: 320', 'Score: 1540',
      `Skills: ${a} (1), ${b} (0)`,
      `Inventory: ${items.potion.name} x2, ${items.dagger.name}, ${items.key.name}`,
      LINK,
    ].join('\n'))
  })

  it('says Victory! and an empty inventory', () => {
    const p = player()
    p.inventory = []
    const lines = runSummary({ won: true, dungeon: 7, player: p }).split('\n')
    expect(lines[0]).toMatch(/Victory!$/)
    expect(lines.at(-2)).toBe('Inventory: empty')
  })
})

describe('whatsappUrl', () => {
  it('encodes the whole text', () => {
    const url = whatsappUrl('a & #\n⚔️')
    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    expect(url).not.toMatch(/[# \n]/)
    expect(decodeURIComponent(url.split('?text=')[1])).toBe('a & #\n⚔️')
  })
})
