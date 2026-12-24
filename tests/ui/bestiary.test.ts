// @vitest-environment happy-dom
import { existsSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { monsters } from '../../src/data'
import type { SheetInfo } from '../../src/game/scenes/BootScene'
import { filterMonsters, showBestiary, SPRITE_VERSIONS, spriteSpec } from '../../src/ui/screens/bestiary'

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

  it('keeps the 5 gremblins as their own monsters with their own sprites', () => {
    for (const cls of ['mage', 'rogue', 'archer', 'shaman', 'brute']) {
      const gremblin = monsters[`gremblin_${cls}`], goblin = monsters[`goblin_${cls}`]
      expect(gremblin, cls).toBeDefined()
      expect(gremblin.name).toMatch(/^Gremblin /)
      expect(gremblin.image).toMatch(/^Gremblin/)
      expect(gremblin.image).not.toBe(goblin.image)
    }
  })

  it('includes all 7 skeleton classes, each with its own sprite', () => {
    const ids = ['skeleton', 'skeleton_archer', 'skeleton_mage', 'skeleton_knight', 'skeleton_berserker', 'skeleton_lancer', 'skeleton_gravedigger']
    const images = new Set<string>()
    for (const id of ids) {
      expect(monsters[id], id).toBeDefined()
      expect(monsters[id].habitats.length).toBeGreaterThan(0)
      images.add(monsters[id].image)
    }
    expect(images.size).toBe(ids.length)
  })

  it('includes the swamp set, with the tormented slime in 3 sprites of its own', () => {
    const ids = ['malign_crocodile', 'dark_basilisk', 'tormented_slime_green', 'tormented_slime_amber', 'tormented_slime_purple', 'lizardman', 'scaled_serpent', 'tar_cobra']
    for (const id of ids) expect(monsters[id], id).toBeDefined()
    const slimes = ['green', 'amber', 'purple'].map((c) => monsters[`tormented_slime_${c}`].image)
    expect(new Set(slimes).size).toBe(3)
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

  it('shows the unused first version of a swamp monster next to the one the game uses', () => {
    showBestiary(root, { onBack: () => {}, manifest })
    expect(root.querySelector('[data-version]')).toBeNull() // Gorgon has a single version
    root.querySelector<HTMLButtonElement>('[data-monster="scaled_serpent"]')!.click()
    const portrait = () => root.querySelector('.bestiary__portrait')!.getAttribute('src')
    expect(portrait()).toBe('/assets/monsters/portraits/ScaledSerpent.png')
    root.querySelector<HTMLButtonElement>('[data-version="0"]')!.click()
    expect(portrait()).toBe('/assets/monsters/portraits/ScaledSerpentV1.png')
    expect(root.querySelector('[data-version="0"]')!.classList.contains('is-active')).toBe(true)
    root.querySelector<HTMLButtonElement>('[data-action="attack"]')!.click()
    expect(root.querySelector('.bestiary__meta')!.textContent).toMatch(/^32×24 · F1\/3/)
    root.querySelector<HTMLButtonElement>('[data-version="1"]')!.click()
    expect(portrait()).toBe('/assets/monsters/portraits/ScaledSerpentV2.png')
    // Picking another monster goes back to the sprite in use
    root.querySelector<HTMLButtonElement>('[data-monster="tar_cobra"]')!.click()
    expect(portrait()).toBe('/assets/monsters/portraits/TarCobra.png')
  })

  it('has every unused version on disk, with all its poses', () => {
    for (const versions of Object.values(SPRITE_VERSIONS)) for (const { image } of versions) {
      expect(spriteSpec(image, 'idle', 'down', manifest), image).not.toBeNull()
      expect(spriteSpec(image, 'death', 'down', manifest), image).not.toBeNull()
      for (const f of [`${image}_turn.png`, `${image}_attack.png`, `portraits/${image}.png`]) expect(existsSync(`public/assets/monsters/${f}`), f).toBe(true)
    }
  })
})
