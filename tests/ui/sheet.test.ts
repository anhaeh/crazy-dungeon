// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBus, type Bus } from '../../src/bridge/bus'
import type { Action, Controller } from '../../src/bridge/controller'
import { key as posKey, type GameState, type NpcDialog } from '../../src/core/types'
import { openBag } from '../../src/ui/panels/bag'
import { confirm } from '../../src/ui/panels/confirm'
import { openMenu } from '../../src/ui/panels/menu'
import { mountMerchant } from '../../src/ui/panels/merchant'
import { cellColor, minimapCellSize } from '../../src/ui/panels/minimap'
import { mountNpcDialogs } from '../../src/ui/panels/npc-dialog'
import { closeSheet, onSheetOpen, openSheet } from '../../src/ui/panels/sheet'
import { openStats } from '../../src/ui/panels/stats'
import { bindKeyboard } from '../../src/ui/keyboard'
import { setup } from '../core/helpers'

function fakeCtrl(s: GameState): Controller & { dispatched: Action[] } {
  const dispatched: Action[] = []
  return { dispatched, dispatch: (a) => { dispatched.push(a) }, setAnimating: () => {}, clearPending: () => {}, getState: () => s }
}
const keydown = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
const down = (el: Element) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }))
const q = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)
const qa = (sel: string) => [...root.querySelectorAll<HTMLElement>(sel)]
const byText = (sel: string, text: string) => qa(sel).find((e) => e.textContent?.includes(text))

let root: HTMLElement
let s: GameState
let ctrl: ReturnType<typeof fakeCtrl>
let bus: Bus
beforeEach(() => {
  root = document.createElement('div'); document.body.append(root)
  s = setup(); ctrl = fakeCtrl(s); bus = createBus()
})
afterEach(() => { closeSheet(); root.remove(); delete document.body.dataset.panel })

describe('openSheet', () => {
  it('blocks game input while open and releases it on close', () => {
    const unbind = bindKeyboard(ctrl)
    const sheet = openSheet(root, 'Bag', document.createElement('div'))
    expect(document.body.dataset.panel).toBe('open')
    keydown('KeyW')
    expect(ctrl.dispatched).toEqual([])
    sheet.close()
    expect(document.body.dataset.panel).toBeUndefined()
    keydown('KeyW')
    expect(ctrl.dispatched).toEqual([{ kind: 'move', dir: 'up' }])
    unbind()
  })

  it('closes with ✕ or a tap outside, calling onClose once', () => {
    const onClose = vi.fn()
    openSheet(root, 'A', document.createElement('div'), { onClose })
    q('.sheet__close')!.click()
    expect(q('.sheet')).toBeNull()
    expect(onClose).toHaveBeenCalledTimes(1)

    openSheet(root, 'B', document.createElement('div'), { onClose })
    down(q('.sheet__panel')!) // inside: stays open
    expect(q('.sheet')).not.toBeNull()
    down(q('.sheet')!) // backdrop
    expect(q('.sheet')).toBeNull()
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('tells onSheetOpen listeners each time a sheet opens, until unsubscribed', () => {
    const fn = vi.fn()
    const off = onSheetOpen(fn)
    openSheet(root, 'A', document.createElement('div'))
    openSheet(root, 'B', document.createElement('div'))
    expect(fn).toHaveBeenCalledTimes(2)
    off()
    openSheet(root, 'C', document.createElement('div'))
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('ignores a pointer click inside a just-opened sheet until a pointerdown lands inside it (tap-through)', () => {
    const fn = vi.fn()
    const b = document.createElement('button')
    b.addEventListener('click', fn)
    openSheet(root, 'A', b)
    // The click synthesized from the tap that opened the sheet (no pointerdown inside it).
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    expect(fn).not.toHaveBeenCalled()
    down(b)
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('lets keyboard-activated clicks (detail 0) through straight away', () => {
    const fn = vi.fn()
    const b = document.createElement('button')
    b.addEventListener('click', fn)
    openSheet(root, 'A', b)
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }))
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('keeps only one sheet open; opening another closes the previous', () => {
    const onClose = vi.fn()
    openSheet(root, 'A', document.createElement('div'), { onClose })
    openSheet(root, 'B', document.createElement('div'))
    expect(qa('.sheet')).toHaveLength(1)
    expect(q('.sheet__title')!.textContent).toBe('B')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(document.body.dataset.panel).toBe('open')
  })
})

describe('confirm', () => {
  it('resolves true on Confirm and false on ✕', async () => {
    const yes = confirm(root, 'Retreat and lose this run?')
    expect(q('.sheet')!.textContent).toContain('Retreat and lose this run?')
    byText('button', 'Confirm')!.click()
    await expect(yes).resolves.toBe(true)
    expect(q('.sheet')).toBeNull()

    const no = confirm(root, 'Sure?')
    q('.sheet__close')!.click()
    await expect(no).resolves.toBe(false)
  })
})

describe('menu', () => {
  it('offers the other view before Retreat, and closes to show it', () => {
    const onChange = vi.fn()
    openMenu({ root, ctrl, bus }, { onRetreat: () => {}, log: { entries: () => [] }, view: { current: '3d', onChange } })
    expect(qa('.sheet__body button').map((b) => b.textContent)).toEqual(['Bag', 'Stats', 'Quest log', 'Save', 'Switch to 2D', 'Retreat'])
    byText('button', 'Switch to 2D')!.click()
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2d')
    expect(q('.sheet')).toBeNull()
  })
  it('lists Bag, Stats, Map, Retreat (no Save) and Retreat asks before calling onRetreat', async () => {
    const onRetreat = vi.fn()
    openMenu({ root, ctrl, bus }, { onRetreat, log: { entries: () => [] } })
    expect(qa('.sheet__body button').map((b) => b.textContent)).toEqual(['Bag', 'Stats', 'Quest log', 'Save', 'Retreat'])
    byText('button', 'Retreat')!.click()
    expect(q('.sheet')!.textContent).toContain('Retreat and lose this run?')
    byText('button', 'Confirm')!.click()
    await Promise.resolve()
    expect(onRetreat).toHaveBeenCalledTimes(1)
  })

  it('shows the run score under the title', () => {
    s.player.score = 340
    openMenu({ root, ctrl, bus }, { onRetreat: () => {}, log: { entries: () => [] } })
    expect(q('.sheet__body .menu')!.firstElementChild!.textContent).toBe('Score: 340')
  })

  it('Bag opens the bag sheet in place of the menu', () => {
    openMenu({ root, ctrl, bus }, { onRetreat: () => {}, log: { entries: () => [] } })
    byText('button', 'Bag')!.click()
    expect(q('.sheet__title')!.textContent).toBe('Bag')
    expect(qa('.sheet')).toHaveLength(1)
  })
})

describe('bag', () => {
  it('shows 10 slots; Use only for potions, Discard for all; refreshes on stateChanged', () => {
    s.player.inventory = ['dagger', 'potion']
    openBag({ root, ctrl, bus })
    expect(qa('.bag__slot')).toHaveLength(10)
    expect(qa('.bag__slot img')).toHaveLength(2)

    qa('.bag__slot')[0].click()
    expect(q('.bag__detail')!.textContent).toContain('Dagger')
    expect(byText('button', 'Use')).toBeUndefined()
    byText('button', 'Discard')!.click()
    expect(ctrl.dispatched).toEqual([{ kind: 'discardItem', index: 0 }])

    qa('.bag__slot')[1].click()
    byText('button', 'Use')!.click()
    expect(ctrl.dispatched[1]).toEqual({ kind: 'useItem', index: 1 })

    s.player.inventory = ['potion']
    bus.emit({ type: 'stateChanged' })
    expect(qa('.bag__slot img')).toHaveLength(1)
    expect(q('.bag__detail')).toBeNull()
  })

  it('styles Discard as secondary for every item', () => {
    s.player.inventory = ['dagger', 'potion', 'key']
    openBag({ root, ctrl, bus })
    for (let i = 0; i < 3; i++) {
      qa('.bag__slot')[i].click()
      expect(byText('button', 'Discard')!.classList.contains('is-secondary')).toBe(true)
    }
  })

  it('stops refreshing once closed', () => {
    openBag({ root, ctrl, bus })
    closeSheet()
    s.player.inventory = ['potion']
    bus.emit({ type: 'stateChanged' })
    expect(q('.bag__slot')).toBeNull()
  })
})

describe('stats', () => {
  it('shows class, level, exp, base and total stats, passive and skills; refreshes', () => {
    s.player.inventory = ['dagger']
    openStats({ root, ctrl, bus })
    const t = q('.sheet__body')!.textContent!
    expect(t).toContain('Paladin')
    expect(t).toContain(`Level ${s.player.level}`)
    expect(t).toContain(`${s.player.exp}/${s.player.nextLevelExp}`)
    expect(t).toContain('ATK10 → 11')
    expect(t).toContain('CRIT10% → 10%')
    expect(t).toContain('Slippery')
    expect(t).toContain('Fury Attack')
    expect(t).toContain('Does the basic attack x 3')
    s.player.level = 7
    bus.emit({ type: 'stateChanged' })
    expect(q('.sheet__body')!.textContent).toContain('Level 7')
  })
})

describe('minimapCellSize', () => {
  it('fits the width, clamped to 2..8 px per cell', () => {
    expect(minimapCellSize(360, 60)).toBe(6)
    expect(minimapCellSize(360, 200)).toBe(2)
    expect(minimapCellSize(360, 20)).toBe(8)
    expect(minimapCellSize(0, 50)).toBe(2)
  })
})

describe('minimap cellColor', () => {
  it('colors only discovered cells; portal green, player white', () => {
    s.dungeon.tiles = [[0, 1, 'P']]
    s.player.pos = { r: 0, c: 0 }
    s.fogEnabled = true
    s.discovered = new Set([posKey({ r: 0, c: 0 }), posKey({ r: 0, c: 1 })])
    expect(cellColor(s, 0, 0)).toBe('#fff')
    expect(cellColor(s, 0, 1)).toBe('#2a2a2a')
    expect(cellColor(s, 0, 2)).toBeNull()
    s.discovered.add(posKey({ r: 0, c: 2 }))
    expect(cellColor(s, 0, 2)).toBe('#3c3')
    s.player.pos = { r: 0, c: 1 }
    expect(cellColor(s, 0, 0)).toBe('#888')
  })

  it('shows everything when fog is disabled', () => {
    s.dungeon.tiles = [[0]]
    s.player.pos = { r: 5, c: 5 }
    s.fogEnabled = false
    s.discovered = new Set()
    expect(cellColor(s, 0, 0)).toBe('#888')
  })
})

describe('npc dialog', () => {
  const open = () => {
    s.dungeon.npcs = [{ id: 'n1', pos: { r: 1, c: 1 }, type: 'viking' }]
    mountNpcDialogs({ root, ctrl, bus })
    bus.emit({ type: 'npcDialog', dialog: { npcId: 'n1', text: 'Hello adventurer.', options: [
      { action: 'payViking', label: 'Teach me', disabled: true }, { action: 'close', label: 'Maybe later' },
    ] } })
  }

  it('opens on npcDialog as a modal with one button per option', () => {
    open()
    expect(document.body.dataset.panel).toBe('open')
    expect(q('.sheet')!.textContent).toContain('Hello adventurer.')
    expect(qa('.dialog__option').map((b) => b.textContent)).toEqual(['Teach me', 'Maybe later'])
  })

  it('disabled options do nothing; enabled ones dispatch then close', () => {
    open()
    byText('.dialog__option', 'Teach me')!.click()
    expect(ctrl.dispatched).toEqual([])
    expect(q('.sheet')).not.toBeNull()
    byText('.dialog__option', 'Maybe later')!.click()
    expect(ctrl.dispatched).toEqual([{ kind: 'npc', npcId: 'n1', action: 'close' }])
    expect(q('.sheet')).toBeNull()
  })

  const show = (dialog: Partial<NpcDialog>) => {
    s.dungeon.npcs = [{ id: 'n1', pos: { r: 1, c: 1 }, type: 'zombie' }]
    mountNpcDialogs({ root, ctrl, bus })
    bus.emit({ type: 'npcDialog', dialog: { npcId: 'n1', text: '', options: [{ action: 'close', label: 'Go away' }], ...dialog } })
  }

  it('shows the portrait in the header, next to the name', () => {
    open()
    expect(q('.sheet__header .sheet__portrait img')!.getAttribute('src')).toBe('assets/npcs/portraits/viking.png')
    expect(q('.sheet__title')!.textContent).toBe('Viking')
  })

  it('paints the highlights without changing the text, ignoring the ones it lacks', () => {
    const text = 'It is said that 5 floors down lives the Beholder.'
    show({ text, highlights: ['Beholder', '5 floors down', 'Dragon', ''] })
    expect(q('.dialog__text')!.textContent).toBe(text)
    expect(qa('.dialog__hl').map((e) => e.textContent)).toEqual(['5 floors down', 'Beholder'])
  })

  it('has one main option; the rest are secondary', () => {
    const main = () => qa('.dialog__option:not(.is-secondary)').map((b) => b.textContent)
    show({})
    expect(main()).toEqual(['Go away'])
    closeSheet()
    show({ options: [{ action: 'payMonk', label: 'Yes', disabled: true }, { action: 'close', label: 'Maybe later' }] })
    expect(main()).toEqual(['Yes'])
    closeSheet()
    show({ options: [{ action: 'breakChest', label: 'Destroy' }, { action: 'openChest', label: 'Open' }] })
    expect(main()).toEqual(['Open'])
  })

  it('closing with ✕ dispatches close once', () => {
    open()
    q('.sheet__close')!.click()
    expect(ctrl.dispatched).toEqual([{ kind: 'npc', npcId: 'n1', action: 'close' }])
  })
})

describe('merchant', () => {
  it('opens on shopOpened, lists stock with prices and gold, buys and refreshes', () => {
    s.player.gold = 450
    s.dungeon.npcs = [{ id: 'm', pos: { r: 1, c: 1 }, type: 'merchant', items: ['dagger', 'potion'], skills: ['heal'] }]
    mountMerchant({ root, ctrl, bus })
    bus.emit({ type: 'shopOpened', npcId: 'm' })
    expect(document.body.dataset.panel).toBe('open')
    expect(q('.sheet__portrait img')!.getAttribute('src')).toBe('assets/npcs/portraits/merchant.png')
    expect(q('.merchant__gold')!.textContent).toContain('450')
    expect(qa('.merchant__row')).toHaveLength(3)
    expect(byText('.merchant__row', 'Dagger')!.textContent).toContain('300')

    byText('.merchant__row', 'Dagger')!.querySelector('button')!.click()
    byText('.merchant__row', 'Divine healing')!.querySelector('button')!.click()
    expect(ctrl.dispatched).toEqual([
      { kind: 'buyItem', npcId: 'm', id: 'dagger' }, { kind: 'buySkill', npcId: 'm', id: 'heal' },
    ])

    s.dungeon.npcs[0].items = ['potion']
    s.player.gold = 150
    bus.emit({ type: 'stateChanged' })
    expect(qa('.merchant__row')).toHaveLength(2)
    expect(q('.merchant__gold')!.textContent).toContain('150')
  })

  it('the tap that opened the shop cannot buy: its click lands before any pointerdown inside', () => {
    s.player.gold = 450
    s.dungeon.npcs = [{ id: 'm', pos: { r: 1, c: 1 }, type: 'merchant', items: ['dagger'] }]
    mountMerchant({ root, ctrl, bus })
    bus.emit({ type: 'shopOpened', npcId: 'm' })
    const buy = byText('.merchant__row', 'Dagger')!.querySelector('button')!
    buy.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    expect(ctrl.dispatched).toEqual([])
    down(buy)
    buy.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    expect(ctrl.dispatched).toEqual([{ kind: 'buyItem', npcId: 'm', id: 'dagger' }])
  })
})
