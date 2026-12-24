import type { Bus } from '../bridge/bus'
import type { Controller } from '../bridge/controller'
import { VILLAGE } from '../core/dungeon/village'
import { CAMPAIGN_KILLS, MAP_NAMES } from '../core/rules/campaign'
import { stats } from '../core/stats'
import type { GameState } from '../core/types'
import { h, onTap } from './dom'

export interface HudOptions { onMenu(): void }

/** Short label for the current floor: `Village` on the Adventure Mode hub, `D1`.. in the dungeon. */
export const floorLabel = (dungeon: number): string => (dungeon === VILLAGE ? 'Village' : `D${dungeon}`)

/** Campaign Mode: the current map and its kills, `Swamp 47/100`; empty in the other modes. */
export function campaignProgress(s: GameState): string {
  const c = s.adventure?.campaign
  return c ? `${MAP_NAMES[c.order[c.index]]} ${c.kills}/${CAMPAIGN_KILLS}` : ''
}

/** Numbers the portrait HUD and the desktop HUD both paint. One formula, two layouts. */
export interface PlayerVitals {
  hp: number
  maxHp: number
  hpPct: number
  level: number
  exp: number
  nextExp: number
  expPct: number
  gold: number
  dungeon: number
  /** `campaignProgress`, shown under the status panel. */
  campaign: string
}

export function playerVitals(s: GameState): PlayerVitals {
  const st = stats(s.player)
  const hp = Math.max(0, st.currentHealth)
  const maxHp = st.maxHealth
  const nextExp = s.player.nextLevelExp
  return {
    hp,
    maxHp,
    hpPct: maxHp > 0 ? hp / maxHp : 0,
    level: s.player.level,
    exp: s.player.exp,
    nextExp,
    expPct: nextExp > 0 ? Math.min(1, s.player.exp / nextExp) : 0,
    gold: s.player.gold,
    dungeon: s.dungeon.number,
    campaign: campaignProgress(s),
  }
}

const pct = (n: number) => `${Math.round(n * 100)}%`

/** Portrait HUD, top-left: heart, HP, Lv | exp | gold | dungeon, and the ≡ button over the corner map. Desktop replaces this composition (`desktop-hud.ts`) without a second copy of these numbers. */
export function mountHud(root: HTMLElement, ctrl: Controller, bus: Bus, opts: HudOptions): HTMLElement {
  const fill = h('div', { class: 'hpbar__fill' })
  const hpText = h('span', { class: 'hpbar__text' })
  const level = h('span', { class: 'topbar__level' })
  const exp = h('span', { class: 'topbar__exp' })
  const gold = h('span', { class: 'topbar__gold' })
  const dungeon = h('span', { class: 'topbar__dungeon' })
  const campaign = h('span', { class: 'topbar__campaign' })
  const menu = h('button', { class: 'topbar__menu ui-control', type: 'button', 'aria-label': 'Menu' })
  onTap(menu, () => opts.onMenu())

  const el = h('div', { class: 'topbar' },
    h('div', { class: 'topbar__info' },
      h('div', { class: 'hpbar hpbar--hud' }, h('div', { class: 'hpbar__track' }, fill), hpText),
      h('div', { class: 'topbar__row' },
        level,
        exp,
        h('span', { class: 'topbar__goldwrap' }, h('img', { class: 'topbar__icon', src: 'assets/ui/hud/gold-coins.png', alt: '' }), gold),
        dungeon,
      ),
      campaign,
    ),
    menu,
  )

  const refresh = () => {
    const v = playerVitals(ctrl.getState())
    fill.style.width = pct(v.hpPct)
    hpText.textContent = `${v.hp}/${v.maxHp}`
    level.textContent = `Lv ${v.level}`
    exp.textContent = `Exp ${v.exp}/${v.nextExp}`
    gold.textContent = String(v.gold)
    dungeon.textContent = floorLabel(v.dungeon)
    campaign.textContent = v.campaign
    campaign.hidden = !v.campaign
  }
  bus.on('stateChanged', refresh)
  refresh()
  root.append(el)
  return el
}
