import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import { canUseSkill } from '../core/rules/skills'
import { h, inputBlocked, onTap } from './dom'
import { floorLabel, playerVitals } from './hud'
import { SKILL_HOTKEYS } from './keyboard'
import { closeSheet } from './panels/sheet'
import { syncSkillSlot, type SkillSlotView } from './skills-bar'

const ART = 'assets/ui/hud/desktop'

export interface DesktopHudOptions {
  onMenu(): void
  /** Opens the same bag sheet as the menu's Bag button. */
  onBag(): void
  /** Opens the same map sheet as the corner map. */
  onMap(): void
}

const pct = (n: number) => Math.round(n * 100)

/**
 * Keyboard-and-mouse HUD. Hidden unless `(pointer: fine)` (see overlay.css); the portrait
 * HUD stays mounted underneath and keeps its own DOM. Life, experience and skill charges
 * come from `playerVitals` / `syncSkillSlot`, not a second copy of those rules.
 * Life sits on the left edge; bag and skill slots stack on the right.
 */
export function mountDesktopHud(
  root: HTMLElement, ctrl: Controller, bus: Bus, opts: DesktopHudOptions, signal?: AbortSignal,
): HTMLElement {
  const hpFill = h('div', { class: 'desk-hp__fill' })
  const hpText = h('span', { class: 'desk-hp__text' })
  const level = h('span', { class: 'desk-xp__level' })
  const expFill = h('div', { class: 'desk-xp__fill' })
  const expText = h('span', { class: 'desk-xp__text' })
  const gold = h('span', { class: 'desk-status__gold-value' })
  const dungeon = h('span', { class: 'desk-status__floor' })
  const campaign = h('span', { class: 'desk-status__campaign' })

  const slots: SkillSlotView[] = SKILL_HOTKEYS.map((key, i) => {
    const el = h('button', { class: 'desk-slot ui-control', type: 'button' })
    const icon = h('img', { class: 'desk-slot__icon', alt: '', draggable: 'false' }) as HTMLImageElement
    const charges = h('span', { class: 'desk-slot__charges' })
    el.append(h('span', { class: 'desk-keycap', 'aria-hidden': 'true' }, key))
    onTap(el, () => {
      const s = ctrl.getState()
      const id = s.player.skills[i]?.id
      if (id && canUseSkill(s, id)) ctrl.dispatch({ kind: 'skill', id })
    })
    return { el, icon, charges, id: '' }
  })

  const bag = h('button', { class: 'desk-bag ui-control', type: 'button', 'aria-label': 'Bag' },
    h('img', { class: 'desk-bag__icon', src: 'assets/ui/hud/desktop/icon-bag.png', alt: '' }),
    h('span', { class: 'desk-keycap', 'aria-hidden': 'true' }, 'I'),
  )
  onTap(bag, () => opts.onBag())
  const menu = h('button', { class: 'desk-menu ui-control', type: 'button', 'aria-label': 'Menu' },
    h('span', { class: 'desk-keycap desk-keycap--wide', 'aria-hidden': 'true' }, 'Esc'),
  )
  onTap(menu, () => opts.onMenu())

  const el = h('div', { class: 'desk-hud' },
    h('div', { class: 'desk-status' },
      dungeon,
      h('span', { class: 'desk-status__gold' },
        h('img', { src: `${ART}/icon-coins.png`, alt: '' }),
        gold,
      ),
      campaign,
    ),
    menu,
    h('span', { class: 'desk-mapkey desk-keycap', 'aria-hidden': 'true' }, 'M'),
    h('div', { class: 'desk-combat' },
      h('div', { class: 'desk-vitals' },
        h('div', { class: 'desk-hp' },
          h('div', { class: 'desk-hp__track' }, hpFill),
          h('img', { class: 'desk-hp__heart', src: `${ART}/icon-heart.png`, alt: '' }),
          hpText,
        ),
        h('div', { class: 'desk-xp' },
          level,
          h('div', { class: 'desk-xp__frame' }, h('div', { class: 'desk-xp__track' }, expFill)),
          expText,
        ),
      ),
      h('div', { class: 'desk-plate' },
        h('div', { class: 'desk-hotbar' }, ...slots.map((slot) => slot.el)),
        bag,
      ),
    ),
  )

  const refresh = () => {
    const s = ctrl.getState()
    const v = playerVitals(s)
    hpFill.style.clipPath = `inset(0 ${100 - pct(v.hpPct)}% 0 0)`
    hpText.textContent = `${v.hp}/${v.maxHp}`
    level.textContent = `Lv ${v.level}`
    expFill.style.width = `${pct(v.expPct)}%`
    expText.textContent = `EXP ${v.exp}/${v.nextExp}`
    gold.textContent = String(v.gold)
    dungeon.textContent = floorLabel(v.dungeon)
    campaign.textContent = v.campaign
    campaign.hidden = !v.campaign
    slots.forEach((slot, i) => {
      syncSkillSlot(slot, s, i)
      if (slot.el.classList.contains('is-disabled') || slot.el.classList.contains('is-empty')) {
        slot.el.classList.remove('is-selected')
      }
    })
  }
  bus.on('stateChanged', refresh)
  refresh()

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Escape') {
      if (document.body.dataset.panel === 'open') { closeSheet(); e.preventDefault(); return }
      if (!inputBlocked()) { opts.onMenu(); e.preventDefault() }
      return
    }
    if (e.code === 'KeyI' && !inputBlocked()) { opts.onBag(); e.preventDefault(); return }
    if (e.code === 'KeyM' && !inputBlocked()) { opts.onMap(); e.preventDefault(); return }
    const digit = /^(?:Digit|Numpad)([1-6])$/.exec(e.code)
    const index = digit ? Number(digit[1]) - 1 : -1
    slots.forEach((slot, i) => {
      const show = i === index
        && !slot.el.classList.contains('is-empty')
        && !slot.el.classList.contains('is-disabled')
        && !inputBlocked()
      slot.el.classList.toggle('is-selected', show)
    })
  }
  const clearSelected = () => { for (const slot of slots) slot.el.classList.remove('is-selected') }
  window.addEventListener('keydown', onKeyDown, { signal })
  window.addEventListener('keyup', clearSelected, { signal })
  window.addEventListener('blur', clearSelected, { signal })

  root.append(el)
  return el
}
