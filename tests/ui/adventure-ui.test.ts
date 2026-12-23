// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBus } from '../../src/bridge/bus'
import type { Action, Controller } from '../../src/bridge/controller'
import { createQuestLog } from '../../src/bridge/quest-log'
import { createRng } from '../../src/core/rng'
import { npcAction } from '../../src/core/rules/npcs'
import { enterAdventureFloor, enterDungeon, newGame } from '../../src/core/state'
import type { GameState } from '../../src/core/types'
import { mountHud } from '../../src/ui/hud'
import { openMenu } from '../../src/ui/panels/menu'
import { mountMerchant } from '../../src/ui/panels/merchant'
import { cellColor, MINIMAP_COLORS } from '../../src/ui/panels/minimap'
import { openQuestLog } from '../../src/ui/panels/quest-log'
import { closeSheet } from '../../src/ui/panels/sheet'

let root: HTMLElement
beforeEach(() => { root = document.createElement('div'); document.body.append(root) })
afterEach(() => { closeSheet(); root.remove() })

function harness(s: GameState) {
  const bus = createBus()
  const dispatched: Action[] = []
  const ctrl: Controller = {
    dispatch: (a) => dispatched.push(a),
    setAnimating: () => {},
    clearPending: () => {},
    getState: () => s,
  }
  return { bus, ctrl, dispatched, deps: { root, ctrl, bus } }
}

describe('Adventure Mode UI', () => {
  it('HUD shows Village in the village and D1 in the dungeon', () => {
    const s = newGame('paladin', createRng(1), 'adventure')
    const { bus, ctrl } = harness(s)
    mountHud(root, ctrl, bus, { onMenu: () => {} })
    expect(root.querySelector('.topbar__dungeon')!.textContent).toBe('Village')
    enterDungeon(s, 1, 99)
    bus.emit({ type: 'stateChanged' })
    expect(root.querySelector('.topbar__dungeon')!.textContent).toBe('D1')
  })

  it('Trainer and Mage sheets open with their own title, portrait and Learn button', () => {
    const s = newGame('paladin', createRng(1), 'adventure')
    const trainer = s.dungeon.npcs.find((n) => n.type === 'trainer')!
    const mage = s.dungeon.npcs.find((n) => n.type === 'mage')!
    const { bus, deps } = harness(s)
    mountMerchant(deps)

    bus.emit({ type: 'shopOpened', npcId: trainer.id })
    expect(root.querySelector('.sheet__title')!.textContent).toBe('Trainer')
    expect(root.querySelector('.sheet__portrait img')!.getAttribute('src')).toBe('assets/npcs/portraits/trainer.png')
    expect(root.querySelector('.merchant__row button')!.textContent).toBe('Learn')

    closeSheet()
    bus.emit({ type: 'shopOpened', npcId: mage.id })
    expect(root.querySelector('.sheet__title')!.textContent).toBe('Mage')
    expect(root.querySelector('.sheet__portrait img')!.getAttribute('src')).toBe('assets/npcs/portraits/mage.png')
    expect(root.querySelector('.merchant__row button')!.textContent).toBe('Learn')
  })

  it('minimap highlights cave and up-stairs with portalUp color', () => {
    const s = newGame('paladin', createRng(1), 'adventure')
    expect(cellColor(s, s.dungeon.portal.r, s.dungeon.portal.c)).toBe(MINIMAP_COLORS.portalUp)

    enterAdventureFloor(s, 2, 'fromAbove', createRng(5))
    const up = s.dungeon.backPortal!
    expect(cellColor(s, up.r, up.c)).toBe(MINIMAP_COLORS.portalUp)
  })

  it('disables Save in Adventure Mode and shows active quest banner in Quest Log', () => {
    const s = newGame('paladin', createRng(1), 'adventure')
    const captain = s.dungeon.npcs.find((n) => n.type === 'captain')!
    npcAction(s, captain.id, 'acceptQuest', createRng(2))
    const { bus, deps } = harness(s)
    const log = createQuestLog(s, bus)

    openMenu(deps, { onRetreat: () => {}, log })
    const save = [...root.querySelectorAll<HTMLButtonElement>('.menu button')].find((b) => b.textContent === 'Save')!
    expect(save.disabled).toBe(true)

    openQuestLog(deps, log)
    expect(root.querySelector('.sheet__title')!.textContent).toBe('Quest log · Village')
    expect(root.querySelector('.quest-banner')!.textContent).toContain('0/8')
  })
})
