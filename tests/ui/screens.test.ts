// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { version } from '../../package.json'
import { showClassSelect } from '../../src/ui/screens/class-select'
import { showEndScreen } from '../../src/ui/screens/end-screen'
import { whatsappUrl } from '../../src/ui/share'
import { showMainMenu } from '../../src/ui/screens/main-menu'

let root: HTMLElement
beforeEach(() => { root = document.createElement('div'); document.body.append(root) })
afterEach(() => root.remove())

const buttons = () => [...root.querySelectorAll<HTMLButtonElement>('button')]
const btn = (text: string) => buttons().find((b) => b.textContent?.trim() === text)
const click = (el: Element | undefined | null) => (el as HTMLElement).click()

describe('showMainMenu', () => {
  it('shows the animated skull, original logo and cinematic home art', () => {
    showMainMenu(root, { onNew: () => {} })
    const srcs = [...root.querySelectorAll('img')].map((i) => i.getAttribute('src'))
    for (const art of [
      'intro__skullHead.gif',
      'intro__title.png',
      'home/bg-desktop.png',
      'home/bg-mobile.png',
      'home/enter_dungeon.png',
      'home/card_frame_default.png',
      'home/card_label_frame.png',
    ])
      expect(srcs.some((s) => s?.endsWith(art))).toBe(true)
    expect(srcs.some((s) => s?.endsWith('intro__fire.gif'))).toBe(false)
    expect(srcs.some((s) => s?.endsWith('intro__hands.gif'))).toBe(false)
  })

  it('shows an Enter the Dungeon card that calls onNew', () => {
    const onNew = vi.fn()
    showMainMenu(root, { onNew })
    expect(buttons().map((b) => b.textContent?.trim())).toEqual(['Enter the Dungeon'])
    click(btn('Enter the Dungeon'))
    expect(onNew).toHaveBeenCalledOnce()
  })

  it('adds Adventure Mode, Campaign, Bestiary and Load only when their callbacks are given', () => {
    const onAdventure = vi.fn()
    const onCampaign = vi.fn()
    const onBestiary = vi.fn()
    const onLoad = vi.fn()
    showMainMenu(root, { onNew: () => {}, onAdventure, onCampaign, onBestiary, onLoad })
    expect(buttons().map((b) => b.textContent?.trim())).toEqual([
      'Enter the Dungeon', 'Adventure Mode', 'Campaign', 'Bestiary', 'Load',
    ])
    const arts = buttons().map((b) => b.querySelector('.home-card__art')?.getAttribute('src'))
    expect(arts).toEqual([
      '/assets/ui/home/enter_dungeon.png',
      '/assets/ui/home/adventure_mode.png',
      '/assets/ui/home/campaign.png',
      '/assets/ui/home/bestiary.png',
      '/assets/ui/home/load.png',
    ])
    click(btn('Adventure Mode'))
    click(btn('Campaign'))
    click(btn('Bestiary'))
    click(btn('Load'))
    expect(onAdventure).toHaveBeenCalledOnce()
    expect(onCampaign).toHaveBeenCalledOnce()
    expect(onBestiary).toHaveBeenCalledOnce()
    expect(onLoad).toHaveBeenCalledOnce()
  })

  it('shows the package version', () => {
    showMainMenu(root, { onNew: () => {} })
    expect(root.querySelector('.intro__version')?.textContent).toBe(`v${version}`)
  })
})

describe('showClassSelect', () => {
  const fakeRenderer = () => {
    const renderer = { setLayout: vi.fn(), rebuild: vi.fn(), destroy: vi.fn() }
    return { renderer, factory: () => renderer }
  }

  it('lists the 4 classes with their animated hero GIF', () => {
    const { factory } = fakeRenderer()
    showClassSelect(root, { onStart: () => {}, onBack: () => {}, createPreviewRenderer: factory })
    const cards = [...root.querySelectorAll<HTMLElement>('.class-card')]
    expect(cards.map((c) => c.dataset.class)).toEqual(['paladin', 'wizard', 'priest', 'archer'])
    expect(cards[1].querySelector('img')!.getAttribute('src')).toBe('/assets/heroes/wizard.gif')
  })

  it('keeps Start Game disabled until a class is picked, then shows its stats, illustration and passive', () => {
    const onStart = vi.fn()
    const { factory } = fakeRenderer()
    showClassSelect(root, { onStart, onBack: () => {}, createPreviewRenderer: factory })
    expect(btn('Start Game')!.disabled).toBe(true)
    expect(root.querySelector<HTMLImageElement>('.hero-select__art')!.hidden).toBe(true)
    click(btn('Start Game'))
    expect(onStart).not.toHaveBeenCalled()
    expect(root.textContent).toContain('Select your hero')

    click(root.querySelector('[data-class="wizard"]'))
    expect(btn('Start Game')!.disabled).toBe(false)
    expect(root.querySelector<HTMLImageElement>('.hero-select__art')!.hidden).toBe(false)
    expect(root.querySelector<HTMLImageElement>('.hero-select__art')!.getAttribute('src')).toBe('/assets/ui/class-select/heroes/wizard.png')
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

  it('supports keyboard navigation, live Attack/Skill sandbox triggers, and full cleanup on Back/unmount', () => {
    vi.useFakeTimers()
    const onBack = vi.fn()
    const { renderer, factory } = fakeRenderer()
    showClassSelect(root, { onStart: () => {}, onBack, createPreviewRenderer: factory })

    const cards = [...root.querySelectorAll<HTMLButtonElement>('.class-card')]
    cards[0].focus()
    cards[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(cards[1])
    expect(cards[1].getAttribute('aria-checked')).toBe('true')
    expect(root.querySelector<HTMLImageElement>('.hero-select__art')!.getAttribute('src')).toBe('/assets/ui/class-select/heroes/wizard.png')

    // Trigger real Attack & Skill preview actions in sandbox
    const atkBtn = root.querySelector<HTMLButtonElement>('[data-preview-action="attack"]')!
    const sklBtn = root.querySelector<HTMLButtonElement>('[data-preview-action="skill"]')!
    expect(atkBtn.disabled).toBe(false)
    expect(sklBtn.disabled).toBe(false)

    atkBtn.click()
    expect(atkBtn.disabled).toBe(true)
    expect(root.querySelector('.hero-select__demo-status')!.textContent).toContain('Basic Attack')

    // Clicking the second active skill button switches & triggers it
    const stormBtn = root.querySelector<HTMLButtonElement>('[data-skill="storm"]')!
    stormBtn.click()
    expect(stormBtn.getAttribute('aria-pressed')).toBe('true')
    expect(sklBtn.disabled).toBe(true)
    expect(root.querySelector('.hero-select__demo-status')!.textContent).toContain('Storm')

    vi.advanceTimersByTime(1500)
    expect(atkBtn.disabled).toBe(false)
    expect(sklBtn.disabled).toBe(false)

    click(btn('Back'))
    expect(onBack).toHaveBeenCalledOnce()
    expect(renderer.destroy).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })

  it('destroys the preview renderer when the screen is unmounted externally', async () => {
    const { renderer, factory } = fakeRenderer()
    showClassSelect(root, { onStart: () => {}, onBack: () => {}, createPreviewRenderer: factory })
    root.replaceChildren()
    await Promise.resolve()
    expect(renderer.destroy).toHaveBeenCalledOnce()
  })

  it('Back calls onBack', () => {
    const onBack = vi.fn()
    const { factory } = fakeRenderer()
    showClassSelect(root, { onStart: () => {}, onBack, createPreviewRenderer: factory })
    click(btn('Back'))
    expect(onBack).toHaveBeenCalledOnce()
  })
})

describe('showEndScreen', () => {
  const base = { dungeon: 4, level: 3, gold: 120, score: 340, shareText: 'run' }
  it('shows "You died" with the run summary and returns to the menu', () => {
    const onMenu = vi.fn()
    showEndScreen(root, { ...base, won: false, onMenu })
    expect(root.querySelector('h1')!.textContent).toBe('You died')
    const text = root.textContent!
    for (const s of ['Dungeon', '4', 'Level', '3', 'Gold', '120', 'Score', '340']) expect(text).toContain(s)
    click(btn('Main Menu'))
    expect(onMenu).toHaveBeenCalledOnce()
  })

  it('Share opens WhatsApp with the run text', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    showEndScreen(root, { ...base, won: false, onMenu: () => {} })
    click(btn('Share'))
    expect(open).toHaveBeenCalledExactlyOnceWith(whatsappUrl('run'), '_blank', 'noopener')
    open.mockRestore()
  })

  it('shows "Victory!" when won', () => {
    showEndScreen(root, { ...base, won: true, onMenu: () => {} })
    expect(root.querySelector('h1')!.textContent).toBe('Victory!')
  })
})
