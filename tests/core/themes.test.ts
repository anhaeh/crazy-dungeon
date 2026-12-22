import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { generateDungeon } from '../../src/core/dungeon/generate'

const THEMES = ['cave', 'crypt', 'inferno', 'plateau']
const SUFFIXES = ['', '_e', '_es', '_esw', '_ew', '_n', '_ne', '_nes', '_nesw', '_new', '_ns', '_nsw', '_nw', '_s', '_sw', '_w']
const IMAGES = [
  'base', 'base_a', 'base_b', 'solid_dot_n',
  'solid_diagonal_e', 'solid_diagonal_w', 'solid_diagonal_ne', 'solid_diagonal_nw',
  ...SUFFIXES.map((s) => `solid${s}`),
]

describe('themes', () => {
  it.each([['mazes', 1], ['boss rooms', 6]])('%s use all four themes', (_name, number) => {
    const seen = new Set<string>()
    for (let seed = 1; seed <= 60; seed++)
      seen.add(generateDungeon({ number, area: 1, playerLevel: 1, learnedSkills: [], seed }).theme)
    expect([...seen].sort()).toEqual(THEMES)
  })

  it.each(THEMES)('%s has every terrain image', (theme) => {
    expect(IMAGES.filter((i) => !existsSync(`public/assets/terrains/${theme}/${i}.png`))).toEqual([])
  })
})
