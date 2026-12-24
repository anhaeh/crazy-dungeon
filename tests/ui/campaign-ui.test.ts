// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBus } from '../../src/bridge/bus'
import type { Controller } from '../../src/bridge/controller'
import { createRng } from '../../src/core/rng'
import { enterAdventureFloor, newGame } from '../../src/core/state'
import type { CampaignMap } from '../../src/core/types'
import { mountHud } from '../../src/ui/hud'
import { showMainMenu } from '../../src/ui/screens/main-menu'
import { natives, showMapSelect } from '../../src/ui/screens/map-select'

let root: HTMLElement
beforeEach(() => { root = document.createElement('div'); document.body.append(root) })
afterEach(() => root.remove())

const button = (label: string) => [...root.querySelectorAll('button')].find((b) => b.textContent === label)!

describe('Campaign UI', () => {
  it('the main menu offers a Campaign button', () => {
    let picked = false
    showMainMenu(root, { onNew: () => {}, onCampaign: () => { picked = true } })
    button('Campaign').click()
    expect(picked).toBe(true)
  })

  it('territory select lists the 6 territories and hands back the chosen one', () => {
    const picks: CampaignMap[] = []
    showMapSelect(root, { hero: 'wizard', onPick: (m) => picks.push(m), onBack: () => {} })
    const cards = [...root.querySelectorAll<HTMLButtonElement>('.map-card')]
    expect(cards.map((c) => c.getAttribute('aria-label'))).toEqual(['Village', 'Swamp', 'Crypt', 'Frozen Village', 'Ashen Town', 'Ruins'])
    expect(cards[0].querySelector('.map-card__scene')!.getAttribute('src')).toBe('/assets/campaign/village.png')
    expect(root.querySelector('.map-select__rider')!.getAttribute('src')).toBe('/assets/campaign/riders/wizard.png')
    const choose = button('Choose Map')
    expect(choose.disabled).toBe(true)

    cards[3].click()
    expect(root.querySelector('.map-select__info h2')!.textContent).toBe('Frozen Village')
    expect(root.querySelectorAll('.map-select__monsters img')).toHaveLength(natives('plateau').length)
    expect(root.querySelector('.map-select__route')!.textContent).toBe('Frozen Village → Ashen Town → Ruins → Village → Swamp → Crypt')
    choose.click()
    expect(picks).toEqual(['frozen_village'])
  })

  it('HUD shows the current map and its kills under the hero panel', () => {
    const s = newGame('paladin', createRng(1), 'campaign', 'crypt')
    const bus = createBus()
    const ctrl: Controller = { dispatch: () => {}, setAnimating: () => {}, clearPending: () => {}, getState: () => s }
    mountHud(root, ctrl, bus, { onMenu: () => {} })
    const progress = root.querySelector<HTMLElement>('.topbar__campaign')!
    expect(progress.textContent).toBe('Crypt 0/100')
    expect(progress.hidden).toBe(false)
    enterAdventureFloor(s, 1, 'fromAbove', createRng(2))
    s.adventure!.campaign!.kills = 47
    bus.emit({ type: 'stateChanged' })
    expect(root.querySelector('.topbar__dungeon')!.textContent).toBe('D1')
    expect(progress.textContent).toBe('Crypt 47/100')
  })

  it('HUD hides the campaign line in the other modes', () => {
    const s = newGame('paladin', createRng(1), 'adventure')
    const ctrl: Controller = { dispatch: () => {}, setAnimating: () => {}, clearPending: () => {}, getState: () => s }
    mountHud(root, ctrl, createBus(), { onMenu: () => {} })
    expect(root.querySelector<HTMLElement>('.topbar__campaign')!.hidden).toBe(true)
  })
})
