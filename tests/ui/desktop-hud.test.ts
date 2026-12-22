// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBus } from '../../src/bridge/bus'
import type { Action, Controller } from '../../src/bridge/controller'
import type { GameState } from '../../src/core/types'
import { mountDesktopHud } from '../../src/ui/desktop-hud'
import { SKILL_HOTKEYS } from '../../src/ui/keyboard'
import { mountSkillsBar } from '../../src/ui/skills-bar'
import { setup } from '../core/helpers'

function fakeCtrl(s: GameState): Controller & { dispatched: Action[] } {
  const dispatched: Action[] = []
  return { dispatched, dispatch: (a) => { dispatched.push(a) }, setAnimating: () => {}, clearPending: () => {}, getState: () => s }
}

const down = (el: Element) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }))
const key = (type: 'keydown' | 'keyup', code: string) => window.dispatchEvent(new KeyboardEvent(type, { code, cancelable: true }))

let root: HTMLElement
let stop: AbortController
beforeEach(() => {
  root = document.createElement('div')
  document.body.append(root)
  stop = new AbortController()
})
afterEach(() => { stop.abort(); root.remove(); delete document.body.dataset.panel })

describe('mountDesktopHud', () => {
  it('paints HP, level, exp, gold and dungeon from the same vitals, and refreshes', () => {
    const s = setup()
    const bus = createBus()
    mountDesktopHud(root, fakeCtrl(s), bus, { onMenu: () => {}, onBag: () => {}, onMap: () => {} }, stop.signal)
    expect(root.querySelector('.desk-hp__text')!.textContent).toBe('75/75')
    expect(root.querySelector('.desk-hp__fill')!.getAttribute('style')).toContain('inset(0 0% 0 0)')
    expect(root.querySelector('.desk-xp__level')!.textContent).toBe('Lv 1')
    expect(root.querySelector('.desk-xp__text')!.textContent).toBe('EXP 0/5')
    expect(root.querySelector<HTMLElement>('.desk-xp__fill')!.style.width).toBe('0%')
    expect(root.querySelector('.desk-status__floor')!.textContent).toBe(`D${s.dungeon.number}`)
    expect(root.querySelector('.desk-status__gold-value')!.textContent).toBe('0')

    s.player.damage = 15
    s.player.gold = 340
    s.player.level = 2
    s.player.exp = 3
    s.player.nextLevelExp = 10
    bus.emit({ type: 'stateChanged' })
    expect(root.querySelector('.desk-hp__text')!.textContent).toBe('60/75')
    expect(root.querySelector('.desk-hp__fill')!.getAttribute('style')).toContain('inset(0 20% 0 0)')
    expect(root.querySelector('.desk-xp__level')!.textContent).toBe('Lv 2')
    expect(root.querySelector('.desk-xp__text')!.textContent).toBe('EXP 3/10')
    expect(root.querySelector<HTMLElement>('.desk-xp__fill')!.style.width).toBe('30%')
    expect(root.querySelector('.desk-status__gold-value')!.textContent).toBe('340')
  })

  it('shows six hotkeys from the real bindings, disables unusable skills and opens the bag and menu', () => {
    const s = setup()
    const ctrl = fakeCtrl(s)
    const onMenu = vi.fn()
    const onBag = vi.fn()
    const onMap = vi.fn()
    mountDesktopHud(root, ctrl, createBus(), { onMenu, onBag, onMap }, stop.signal)
    const slots = [...root.querySelectorAll<HTMLElement>('.desk-slot')]
    expect(slots).toHaveLength(SKILL_HOTKEYS.length)
    expect(slots.map((slot) => slot.querySelector('.desk-keycap')!.textContent)).toEqual([...SKILL_HOTKEYS])
    expect(root.querySelector('.desk-bag .desk-keycap')!.textContent).toBe('I')
    expect(root.querySelector('.desk-menu .desk-keycap')!.textContent).toBe('Esc')
    expect(root.querySelector('.desk-mapkey')!.textContent).toBe('M')
    expect(slots[0].querySelector('.desk-slot__charges')!.textContent).toBe('3/3')
    expect(slots[0].classList.contains('is-disabled')).toBe(false)
    expect(slots[1].classList.contains('is-disabled')).toBe(true)
    expect(slots[2].classList.contains('is-empty')).toBe(true)
    expect(slots[2].querySelector('img')).toBeNull()
    down(slots[1])
    down(slots[0])
    expect(ctrl.dispatched).toEqual([{ kind: 'skill', id: 'fury_attack' }])
    down(root.querySelector('.desk-bag')!)
    down(root.querySelector('.desk-menu')!)
    expect(onBag).toHaveBeenCalledOnce()
    expect(onMenu).toHaveBeenCalledOnce()
    key('keydown', 'KeyI')
    key('keydown', 'KeyM')
    key('keydown', 'Escape')
    expect(onBag).toHaveBeenCalledTimes(2)
    expect(onMap).toHaveBeenCalledOnce()
    expect(onMenu).toHaveBeenCalledTimes(2)
    document.body.dataset.panel = 'open'
    key('keydown', 'KeyI')
    key('keydown', 'Escape')
    expect(onBag).toHaveBeenCalledTimes(2)
    expect(onMenu).toHaveBeenCalledTimes(2)
  })

  it('selects a usable slot while its number key is held, and not a disabled one or while a panel is open', () => {
    const s = setup()
    mountDesktopHud(root, fakeCtrl(s), createBus(), { onMenu: () => {}, onBag: () => {}, onMap: () => {} }, stop.signal)
    const slots = [...root.querySelectorAll<HTMLElement>('.desk-slot')]
    key('keydown', 'Digit1')
    expect(slots[0].classList.contains('is-selected')).toBe(true)
    key('keyup', 'Digit1')
    expect(slots[0].classList.contains('is-selected')).toBe(false)
    key('keydown', 'Digit2')
    expect(slots[1].classList.contains('is-selected')).toBe(false)
    key('keyup', 'Digit2')
    document.body.dataset.panel = 'open'
    key('keydown', 'Digit1')
    expect(slots[0].classList.contains('is-selected')).toBe(false)
  })

  it('does not add portrait skill slots', () => {
    mountDesktopHud(root, fakeCtrl(setup()), createBus(), { onMenu: () => {}, onBag: () => {}, onMap: () => {} }, stop.signal)
    mountSkillsBar(root, fakeCtrl(setup()), createBus())
    expect(root.querySelectorAll('.skill-slot')).toHaveLength(6)
    expect(root.querySelectorAll('.desk-slot')).toHaveLength(6)
  })
})
