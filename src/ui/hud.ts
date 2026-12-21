import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import { stats } from '../core/stats'
import { h, onTap } from './dom'

export interface HudOptions { onMenu(): void }

/** Gothic HUD top-left (heart medallion + framed HP bar, Lv | gold | D panel) and the ≡ menu button top-right. */
export function mountHud(root: HTMLElement, ctrl: Controller, bus: Bus, opts: HudOptions): HTMLElement {
  const fill = h('div', { class: 'hpbar__fill' })
  const hpText = h('span', { class: 'hpbar__text' })
  const level = h('span', { class: 'topbar__level' })
  const gold = h('span', { class: 'topbar__gold' })
  const dungeon = h('span', { class: 'topbar__dungeon' })
  const menu = h('button', { class: 'topbar__menu ui-control', type: 'button', 'aria-label': 'Menu' })
  onTap(menu, () => opts.onMenu())

  const el = h('div', { class: 'topbar' },
    h('div', { class: 'topbar__info' },
      h('div', { class: 'topbar__row' },
        h('img', { class: 'topbar__heart', src: 'assets/ui/hud/heart-medallion.png', alt: '' }),
        h('div', { class: 'hpbar hpbar--hud' }, h('div', { class: 'hpbar__track' }, fill), hpText),
      ),
      h('div', { class: 'topbar__row' },
        level,
        h('span', { class: 'topbar__goldwrap' }, h('img', { class: 'topbar__icon', src: 'assets/ui/hud/gold-coins.png', alt: '' }), gold),
        dungeon,
      ),
    ),
    menu,
  )

  const refresh = () => {
    const s = ctrl.getState()
    const st = stats(s.player)
    const hp = Math.max(0, st.currentHealth)
    fill.style.width = `${Math.round((hp / st.maxHealth) * 100)}%`
    hpText.textContent = `${hp}/${st.maxHealth}`
    level.textContent = `Lv ${s.player.level}`
    gold.textContent = String(s.player.gold)
    dungeon.textContent = `D${s.dungeon.number}`
  }
  bus.on('stateChanged', refresh)
  refresh()
  root.append(el)
  return el
}
