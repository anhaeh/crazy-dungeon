// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBus } from '../../src/bridge/bus'
import type { Action, Controller } from '../../src/bridge/controller'
import { monsterGold } from '../../src/core/rules/combat'
import type { GameState } from '../../src/core/types'
import { items } from '../../src/data'
import { mountDpad } from '../../src/ui/dpad'
import { mountHud } from '../../src/ui/hud'
import { mountRotateNotice } from '../../src/ui/rotate-notice'
import { bindKeyboard } from '../../src/ui/keyboard'
import { mountSkillsBar } from '../../src/ui/skills-bar'
import { mountTargetCard } from '../../src/ui/target-card'
import { setup } from '../core/helpers'

function fakeCtrl(s: GameState): Controller & { dispatched: Action[] } {
  const dispatched: Action[] = []
  return { dispatched, dispatch: (a) => { dispatched.push(a) }, setAnimating: () => {}, clearPending: () => {}, getState: () => s }
}
const down = (el: Element) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }))
const key = (code: string) => {
  const e = new KeyboardEvent('keydown', { code, cancelable: true })
  window.dispatchEvent(e)
  return e
}
/** happy-dom answers `(pointer: coarse)` from navigator.maxTouchPoints. */
const touch = (coarse: boolean) => Object.defineProperty(navigator, 'maxTouchPoints', { value: coarse ? 5 : 0, configurable: true })

type HappyWindow = { happyDOM: { setViewport(v: { width: number; height: number }): void } }
const viewport = (width: number, height: number) => (window as unknown as HappyWindow).happyDOM.setViewport({ width, height })

let root: HTMLElement
beforeEach(() => { viewport(390, 844); touch(true); root = document.createElement('div'); document.body.append(root) })
afterEach(() => { root.remove(); delete document.body.dataset.panel })

describe('bindKeyboard', () => {
  it('maps WASD/arrows to move, Space to confirm, digits to the n-th skill; unbind stops it', () => {
    const s = setup()
    const ctrl = fakeCtrl(s)
    const unbind = bindKeyboard(ctrl)
    key('KeyW'); key('ArrowLeft'); key('Space'); key('Digit2'); key('Digit6'); key('KeyQ')
    expect(ctrl.dispatched).toEqual([
      { kind: 'move', dir: 'up' }, { kind: 'move', dir: 'left' }, { kind: 'confirm' },
      { kind: 'skill', id: s.player.skills[1].id },
    ])
    unbind()
    key('KeyD')
    expect(ctrl.dispatched).toHaveLength(4)
  })

  it('ignores keys while a panel is open', () => {
    const ctrl = fakeCtrl(setup())
    const unbind = bindKeyboard(ctrl)
    document.body.dataset.panel = 'open'
    const e = key('KeyW')
    expect(ctrl.dispatched).toEqual([])
    expect(e.defaultPrevented).toBe(false) // the open panel keeps its keys
    unbind()
  })

  it('ignores keys in landscape on a phone (rotate notice up)', () => {
    const ctrl = fakeCtrl(setup())
    const unbind = bindKeyboard(ctrl)
    viewport(844, 390)
    key('KeyW')
    viewport(390, 844)
    key('KeyW')
    expect(ctrl.dispatched).toEqual([{ kind: 'move', dir: 'up' }])
    unbind()
  })

  it('keeps working in a landscape window with a fine pointer (desktop)', () => {
    const ctrl = fakeCtrl(setup())
    const unbind = bindKeyboard(ctrl)
    touch(false)
    viewport(1440, 800)
    key('KeyW')
    expect(ctrl.dispatched).toEqual([{ kind: 'move', dir: 'up' }])
    unbind()
  })
})

describe('mountRotateNotice', () => {
  it('is shown only in landscape on a touch device', () => {
    const el = mountRotateNotice(root)
    expect(el.hidden).toBe(true)
    viewport(844, 390)
    expect(el.hidden).toBe(false)
    viewport(390, 844)
    expect(el.hidden).toBe(true)
    touch(false)
    viewport(1440, 800)
    expect(el.hidden).toBe(true)
  })
})

describe('mountDpad', () => {
  it('dispatches a move per direction on pointerdown and confirm from the center', () => {
    const ctrl = fakeCtrl(setup())
    mountDpad(root, ctrl, createBus())
    for (const d of ['up', 'down', 'left', 'right']) down(root.querySelector(`[data-dir="${d}"]`)!)
    down(root.querySelector('.dpad__center')!)
    expect(ctrl.dispatched).toEqual([
      { kind: 'move', dir: 'up' }, { kind: 'move', dir: 'down' },
      { kind: 'move', dir: 'left' }, { kind: 'move', dir: 'right' }, { kind: 'confirm' },
    ])
  })

  it('center icon follows the selection (attack / talk / neutral)', () => {
    const s = setup()
    const bus = createBus()
    mountDpad(root, fakeCtrl(s), bus)
    const center = root.querySelector<HTMLElement>('.dpad__center')!
    expect(center.dataset.mode).toBe('attack')
    s.selection = { kind: 'npc', id: 'n1' }
    bus.emit({ type: 'stateChanged' })
    expect(center.dataset.mode).toBe('talk')
    s.selection = null
    bus.emit({ type: 'selected', selection: null })
    expect(center.dataset.mode).toBe('none')
  })

  it('does nothing while a panel is open', () => {
    const ctrl = fakeCtrl(setup())
    mountDpad(root, ctrl, createBus())
    document.body.dataset.panel = 'open'
    down(root.querySelector('[data-dir="up"]')!)
    expect(ctrl.dispatched).toEqual([])
  })
})

describe('mountSkillsBar', () => {
  it('renders 6 slots with charges/points, disables unusable skills and dispatches usable ones', () => {
    const s = setup() // paladin: fury_attack, heal; a live monster is selected; full health
    const ctrl = fakeCtrl(s)
    const bus = createBus()
    mountSkillsBar(root, ctrl, bus)
    const slots = root.querySelectorAll<HTMLElement>('.skill-slot')
    expect(slots).toHaveLength(6)
    expect(slots[0].querySelector('.skill-slot__charges')!.textContent).toBe('3/3')
    expect(slots[0].classList.contains('is-disabled')).toBe(false)
    expect(slots[1].classList.contains('is-disabled')).toBe(true) // heal at full health
    expect(slots[2].children).toHaveLength(0) // empty slot
    down(slots[1]); down(slots[2]); down(slots[0])
    expect(ctrl.dispatched).toEqual([{ kind: 'skill', id: 'fury_attack' }])
    const icon = slots[0].querySelector('img')
    s.player.skills[0].charges = 0
    bus.emit({ type: 'stateChanged' })
    expect(slots[0].querySelector('img')).toBe(icon) // updated in place
    expect(slots[0].querySelector('.skill-slot__charges')!.textContent).toBe('0/3')
    expect(slots[0].classList.contains('is-disabled')).toBe(true)
  })
})

describe('mountHud', () => {
  it('shows HP, level, gold and dungeon number, refreshes on stateChanged; ≡ calls onMenu', () => {
    const s = setup()
    const bus = createBus()
    const onMenu = vi.fn()
    mountHud(root, fakeCtrl(s), bus, { onMenu })
    const text = () => root.querySelector('.topbar')!.textContent!.replace(/\s+/g, ' ')
    expect(text()).toContain('75/75')
    expect(text()).toContain('Lv 1')
    expect(text()).toContain(`D${s.dungeon.number}`)
    expect(text()).toContain('Exp 0/5')
    s.player.damage = 15; s.player.gold = 340; s.player.level = 2; s.player.exp = 3; s.player.nextLevelExp = 10
    bus.emit({ type: 'stateChanged' })
    expect(text()).toContain('60/75')
    expect(text()).toContain('Lv 2')
    expect(text()).toContain('340')
    expect(text()).toContain('Exp 3/10')
    expect(root.querySelector<HTMLElement>('.hpbar__fill')!.style.width).toBe('80%')
    down(root.querySelector('.topbar__menu')!)
    expect(onMenu).toHaveBeenCalledOnce()
  })
})

describe('mountTargetCard', () => {
  it('shows the damage and gold the selected monster will actually deal and drop, hidden for NPCs', () => {
    const s = setup()
    s.dungeon.monsters[0].level = 3
    s.player.inventory = []
    const bus = createBus()
    mountTargetCard(root, fakeCtrl(s), bus)
    const row = root.querySelector<HTMLElement>('.target-card__stats')!
    const panel = root.querySelector<HTMLElement>('.target-card__panel')!
    expect(panel.hidden).toBe(false)
    expect(root.querySelector('.target-card__attack')!.textContent).toBe('5') // 2 + level 3
    expect(root.querySelector('.target-card__gold')!.textContent).toBe('35')
    expect(row.querySelector('.target-card__level')!.textContent).toBe('Lv 3')
    expect(row.textContent).not.toContain('Exp')
    expect(row.children).toHaveLength(3) // attack | gold | level

    const goldItem = Object.keys(items).find((id) => items[id].type === 'gold')!
    s.player.inventory = [goldItem]
    bus.emit({ type: 'stateChanged' })
    expect(root.querySelector('.target-card__gold')!.textContent).toBe(String(monsterGold(s.dungeon.monsters[0], s.player)))
    expect(monsterGold(s.dungeon.monsters[0], s.player)).toBeGreaterThan(35)

    s.dungeon.npcs = [{ id: 'n1', pos: { r: 3, c: 3 }, type: 'monk' }]
    s.selection = { kind: 'npc', id: 'n1' }
    bus.emit({ type: 'selected', selection: s.selection })
    expect(panel.hidden).toBe(true)
  })

  it('shows the selected monster with portrait, name, level and HP; hides without selection', () => {
    const s = setup('goblin')
    const bus = createBus()
    mountTargetCard(root, fakeCtrl(s), bus)
    const card = root.querySelector<HTMLElement>('.target-card')!
    expect(card.hidden).toBe(false)
    expect(card.querySelector('img')!.getAttribute('src')).toBe('assets/monsters/portraits/Goblin.png')
    expect(card.textContent).toContain('Goblin')
    expect(card.querySelector('.target-card__name')!.textContent).toBe('Goblin')
    expect(card.querySelector('.target-card__level')!.textContent).toBe('Lv 1')
    s.dungeon.monsters[0].damage = 5
    bus.emit({ type: 'stateChanged' })
    expect(card.textContent).toMatch(/\d+\/\d+/)
    s.selection = null
    bus.emit({ type: 'selected', selection: null })
    expect(card.hidden).toBe(true)
  })

  it('shows a prop with a button to search it, until it is searched', () => {
    const s = setup()
    s.dungeon.theme = 'cave'
    s.dungeon.props = { '1_1': 'giant_mushroom' }
    s.selection = { kind: 'prop', id: '1_1' }
    const ctrl = fakeCtrl(s)
    const bus = createBus()
    mountTargetCard(root, ctrl, bus)
    mountDpad(root, ctrl, bus)
    const card = root.querySelector<HTMLElement>('.target-card')!
    const button = card.querySelector<HTMLElement>('.target-card__interact')!
    expect(card.querySelector('img')!.getAttribute('src')).toBe('assets/terrains/cave/portraits/giant_mushroom.png')
    expect(card.querySelector('.target-card__name')!.textContent).toBe('Giant mushroom')
    expect(button.hidden).toBe(false)
    expect(root.querySelector<HTMLElement>('.dpad__center')!.dataset.mode).toBe('interact')
    down(button)
    expect(ctrl.dispatched).toEqual([{ kind: 'confirm' }])
    s.searched.set('1_1', null)
    bus.emit({ type: 'stateChanged' })
    expect(card.hidden).toBe(true)
  })

  it('shows an NPC portrait and name', () => {
    const s = setup()
    s.dungeon.npcs = [{ id: 'n1', pos: { r: 1, c: 1 }, type: 'merchant' }]
    s.selection = { kind: 'npc', id: 'n1' }
    mountTargetCard(root, fakeCtrl(s), createBus())
    const card = root.querySelector<HTMLElement>('.target-card')!
    expect(card.querySelector('img')!.getAttribute('src')).toBe('assets/npcs/portraits/merchant.png')
    expect(card.textContent).toContain('Merchant')
  })
})
