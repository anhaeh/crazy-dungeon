import { describe, expect, it } from 'vitest'
import { generateDungeon } from '../../src/core/dungeon/generate'
import { canBlock } from '../../src/core/dungeon/props'
import { key } from '../../src/core/types'
import type { Dungeon, Pos } from '../../src/core/types'
import { props } from '../../src/data'

const make = (number: number, seed: number) => generateDungeon({ number, area: 1, playerLevel: 1, learnedSkills: [], seed })
const CASES = [1, 2, 6, 10, 15].flatMap((number) => Array.from({ length: 60 }, (_, i) => make(number, i + 1)))
const parse = (k: string): Pos => { const [r, c] = k.split('_').map(Number); return { r, c } }

/** Cells reached on foot from the start; `blocked` cells are touched but not crossed. */
function reach(d: Dungeon, blocked: Set<string>): Set<string> {
  const seen = new Set([key(d.playerStart)])
  const queue = [d.playerStart]
  while (queue.length) {
    const p = queue.pop()!
    for (const [r, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = { r: p.r + r, c: p.c + c }
      const tile = d.tiles[q.r]?.[q.c]
      if (tile === undefined || tile === 1 || seen.has(key(q))) continue
      seen.add(key(q))
      if (!blocked.has(key(q))) queue.push(q)
    }
  }
  return seen
}

describe('props', () => {
  it('never cut the map, with the npcs in the way too', () => {
    for (const d of CASES) {
      const npcs = d.npcs.map((n) => key(n.pos))
      const before = reach(d, new Set(npcs))
      const after = reach(d, new Set([...npcs, ...Object.keys(d.props)]))
      expect([...before].filter((k) => !after.has(k) && !d.props[k])).toEqual([])
    }
  })

  it('never force a fight that could be avoided', () => {
    for (const d of CASES) {
      const others = [...d.npcs, ...d.monsters].map((x) => key(x.pos))
      const monsters = new Set(d.monsters.map((m) => key(m.pos))) // one may end up behind another
      const before = reach(d, new Set(others))
      const after = reach(d, new Set([...others, ...Object.keys(d.props)]))
      expect([...before].filter((k) => !after.has(k) && !d.props[k] && !monsters.has(k))).toEqual([])
    }
  })

  it('stand on free floor, apart from each other, the start and the portal', () => {
    for (const d of CASES) {
      const taken = new Set([...d.npcs, ...d.monsters].map((x) => key(x.pos)).concat(Object.keys(d.items)))
      const cells = Object.keys(d.props)
      for (const k of cells) {
        const p = parse(k)
        expect(d.tiles[p.r][p.c]).toBe(0)
        expect(taken.has(k)).toBe(false)
        for (const q of [d.playerStart, d.portal, ...cells.filter((o) => o !== k).map(parse)])
          expect(Math.max(Math.abs(p.r - q.r), Math.abs(p.c - q.c))).toBeGreaterThan(1)
      }
    }
  })

  it('belong to the theme, and tall ones have a wall behind', () => {
    for (const d of CASES) for (const [k, id] of Object.entries(d.props)) {
      const def = props[d.theme].find((p) => p.id === id)!
      const { r, c } = parse(k)
      if (def.tall) expect(d.tiles[r - 1][c]).toBe(1)
    }
  })

  it('show up in every dungeon, boss rooms included', () => {
    for (const d of CASES) expect(Object.keys(d.props).length).toBeGreaterThan(0)
  })
})

describe('canBlock', () => {
  const on = (...rows: string[]) => (p: Pos) => rows[p.r]?.[p.c] === '.'
  it('allows corners, walls and dead ends', () => {
    expect(canBlock({ r: 1, c: 1 }, on('###', '#..', '#..'))).toBe(true)
    expect(canBlock({ r: 1, c: 1 }, on('###', '...', '...'))).toBe(true)
    expect(canBlock({ r: 1, c: 1 }, on('###', '#.#', '#.#'))).toBe(true)
    expect(canBlock({ r: 1, c: 1 }, on('...', '...', '...'))).toBe(true)
  })
  it('refuses corridors, doors and bends', () => {
    expect(canBlock({ r: 1, c: 1 }, on('#.#', '#.#', '#.#'))).toBe(false)
    expect(canBlock({ r: 1, c: 1 }, on('#.#', '...', '...'))).toBe(false)
    expect(canBlock({ r: 1, c: 1 }, on('###', '#..', '#.#'))).toBe(false)
  })
})
