// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { showClassSelect } from '../../src/ui/screens/class-select'
import { showEndScreen } from '../../src/ui/screens/end-screen'
import { showMainMenu } from '../../src/ui/screens/main-menu'

let root: HTMLElement
beforeEach(() => { root = document.createElement('div'); document.body.append(root) })
afterEach(() => root.remove())

const buttons = () => [...root.querySelectorAll<HTMLButtonElement>('button')]
const btn = (text: string) => buttons().find((b) => b.textContent?.trim() === text)
const click = (el: Element | undefined | null) => (el as HTMLElement).click()

describe('showMainMenu', () => {
  it('shows the intro art and a New Game button that calls onNew', () => {
    const onNew = vi.fn()
    showMainMenu(root, { onNew })
    const srcs = [...root.querySelectorAll('img')].map((i) => i.getAttribute('src'))
    for (const art of ['intro__title.png', 'intro__skullHead.gif', 'intro__fire.gif', 'intro__hands.gif'])
      expect(srcs.some((s) => s?.endsWith(art))).toBe(true)
    expect(buttons().map((b) => b.textContent)).toEqual(['New Game'])
    click(btn('New Game'))
    expect(onNew).toHaveBeenCalledOnce()
  })

  it('adds Load only when onLoad is given', () => {
    const onLoad = vi.fn()
    showMainMenu(root, { onNew: () => {}, onLoad })
    expect(buttons().map((b) => b.textContent)).toEqual(['New Game', 'Load'])
    click(btn('Load'))
    expect(onLoad).toHaveBeenCalledOnce()
  })

  it('switches between the 2D and 3D views, always offering the other one', () => {
    const onChange = vi.fn()
    showMainMenu(root, { onNew: () => {}, view: { current: '3d', onChange } })
    click(btn('Switch to 2D'))
    expect(onChange).toHaveBeenLastCalledWith('2d')
    expect(btn('Switch to 2D')).toBeUndefined()
    click(btn('Switch to 3D'))
    expect(onChange).toHaveBeenLastCalledWith('3d')
    expect(btn('Switch to 2D')).toBeDefined()
  })
})

describe('showClassSelect', () => {
  it('lists the 4 classes with their animated hero GIF', () => {
    showClassSelect(root, { onStart: () => {}, onBack: () => {} })
    const cards = [...root.querySelectorAll<HTMLElement>('.class-card')]
    expect(cards.map((c) => c.dataset.class)).toEqual(['paladin', 'wizard', 'priest', 'archer'])
    expect(cards[1].querySelector('img')!.getAttribute('src')).toBe('/assets/heroes/wizard.gif')
  })

  it('keeps Start Game disabled until a class is picked, then shows its stats and passive', () => {
    const onStart = vi.fn()
    showClassSelect(root, { onStart, onBack: () => {} })
    expect(btn('Start Game')!.disabled).toBe(true)
    click(btn('Start Game'))
    expect(onStart).not.toHaveBeenCalled()
    expect(root.textContent).toContain('Select your hero')

    click(root.querySelector('[data-class="wizard"]'))
    expect(btn('Start Game')!.disabled).toBe(false)
    const info = root.querySelector('.class-select__info')!.textContent!
    expect(info).toContain('Wizard')
    expect(info).toContain('HP 65')
    expect(info).toContain('ATK 8')
    expect(info).toContain('CRIT 7%')
    expect(info).toContain('Bounty hunter')
    expect(root.querySelector('[data-class="wizard"]')!.classList.contains('is-selected')).toBe(true)

    click(btn('Start Game'))
    expect(onStart).toHaveBeenCalledWith('wizard')
  })

  it('Back calls onBack', () => {
    const onBack = vi.fn()
    showClassSelect(root, { onStart: () => {}, onBack })
    click(btn('Back'))
    expect(onBack).toHaveBeenCalledOnce()
  })
})

describe('showEndScreen', () => {
  const base = { dungeon: 4, level: 3, gold: 120, score: 340 }
  it('shows "You died" with the run summary and returns to the menu', () => {
    const onMenu = vi.fn()
    showEndScreen(root, { ...base, won: false, onMenu })
    expect(root.querySelector('h1')!.textContent).toBe('You died')
    const text = root.textContent!
    for (const s of ['Dungeon', '4', 'Level', '3', 'Gold', '120', 'Score', '340']) expect(text).toContain(s)
    click(btn('Main Menu'))
    expect(onMenu).toHaveBeenCalledOnce()
  })

  it('shows "Victory!" when won', () => {
    showEndScreen(root, { ...base, won: true, onMenu: () => {} })
    expect(root.querySelector('h1')!.textContent).toBe('Victory!')
  })
})
