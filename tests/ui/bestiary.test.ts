// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { monsters } from '../../src/data'
import type { SheetInfo } from '../../src/game/scenes/BootScene'
import { filterMonsters, showBestiary, spriteSpec } from '../../src/ui/screens/bestiary'

const manifest = JSON.parse(readFileSync('public/assets/sprites/manifest.json', 'utf8')) as Record<string, SheetInfo>

let root: HTMLElement
beforeEach(() => { root = document.createElement('div'); document.body.append(root) })
afterEach(() => root.remove())

describe('Bestiary helpers', () => {
  it('filters monsters by habitat and boss status', () => {
    expect(filterMonsters('all')).toHaveLength(Object.keys(monsters).length)
    const inferno = filterMonsters('inferno')
    expect(inferno.length).toBeGreaterThan(0)
    for (const [, def] of inferno) expect(def.habitats).toContain('inferno')
    const bosses = filterMonsters('boss')
    expect(bosses).toHaveLength(7)
    for (const [id] of bosses) expect(id.startsWith('boss_')).toBe(true)
  })

  it('includes all 7 goblin classes in Monsters.json and the Bestiary', () => {
    const goblinIds = [
      'goblin',
      'goblin_marauder',
      'goblin_mage',
      'goblin_rogue',
      'goblin_archer',
      'goblin_shaman',
      'goblin_brute',
    ]
    for (const id of goblinIds) {
      expect(monsters[id], id).toBeDefined()
      expect(monsters[id].habitats.length).toBeGreaterThan(0)
      expect(monsters[id].lore.length).toBeGreaterThan(0)
    }
    const allIds = filterMonsters('all').map(([id]) => id)
    for (const id of goblinIds) expect(allIds).toContain(id)
  })

  it('resolves idle (4 directions), attack (4 directions) and death sprite specs for every monster', () => {
    for (const def of Object.values(monsters)) {
      for (const dir of ['down', 'left', 'right', 'up'] as const) {
        const idle = spriteSpec(def.image, 'idle', dir, manifest)
        expect(idle, `${def.image} idle ${dir}`).not.toBeNull()
        expect(idle!.vertical).toBe(dir === 'down')
        const atk = spriteSpec(def.image, 'attack', dir, manifest)
        expect(atk, `${def.image} attack ${dir}`).not.toBeNull()
        expect(atk!.frames).toBe(3)
        expect(atk!.vertical).toBe(false)
      }
      const death = spriteSpec(def.image, 'death', 'down', manifest)
      expect(death, `${def.image} death`).not.toBeNull()
      expect(death!.vertical).toBe(true)
    }
  })
})

describe('showBestiary', () => {
  it('renders all monsters, switches detail sheet on click, filters by habitat, switches pose/direction, and calls onBack', () => {
    const onBack = vi.fn()
    showBestiary(root, { onBack, manifest })

    expect(root.querySelectorAll('.bestiary__card')).toHaveLength(Object.keys(monsters).length)

    // Pick Imp and verify portrait, stats, habitat tag and lore
    const impCard = root.querySelector<HTMLButtonElement>('[data-monster="imp"]')!
    impCard.click()
    expect(root.querySelector('.bestiary__name')!.textContent).toBe('Imp')
    expect(root.querySelector('.bestiary__portrait')!.getAttribute('src')).toBe('/assets/monsters/portraits/Imp.png')
    expect(root.querySelector('.bestiary__detail')!.textContent).toContain('Inferno')
    expect(root.querySelector('.bestiary__lore')!.textContent).toBe(monsters.imp.lore)

    // Switch to Attack + Left direction, then Death (which disables direction buttons)
    root.querySelector<HTMLButtonElement>('[data-action="attack"]')!.click()
    root.querySelector<HTMLButtonElement>('[data-dir="left"]')!.click()
    expect(root.querySelector('[data-action="attack"]')!.classList.contains('is-active')).toBe(true)
    expect(root.querySelector('[data-dir="left"]')!.classList.contains('is-active')).toBe(true)
    expect(root.querySelector('.bestiary__meta')!.textContent).toContain('F1/3')

    // Step frame advances the frame counter
    root.querySelector<HTMLButtonElement>('[data-control="step"]')!.click()
    expect(root.querySelector('.bestiary__meta')!.textContent).toContain('F2/3')

    root.querySelector<HTMLButtonElement>('[data-action="death"]')!.click()
    expect(root.querySelector<HTMLButtonElement>('[data-dir="left"]')!.disabled).toBe(true)

    // Filter by Plateau
    root.querySelector<HTMLButtonElement>('[data-filter="plateau"]')!.click()
    const plateauCards = [...root.querySelectorAll<HTMLElement>('.bestiary__card')]
    expect(plateauCards.length).toBe(filterMonsters('plateau').length)
    for (const c of plateauCards) expect(monsters[c.dataset.monster!].habitats).toContain('plateau')

    // Back button
    root.querySelector<HTMLButtonElement>('.bestiary__footer button')!.click()
    expect(onBack).toHaveBeenCalledOnce()
  })
})
