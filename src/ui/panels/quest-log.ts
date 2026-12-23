import type { QuestLog } from '../../bridge/quest-log'
import { isVillage } from '../../core/dungeon/village'
import { questComplete } from '../../core/rules/quest'
import type { LogKind } from '../../core/types'
import { h } from '../dom'
import { openSheet, type PanelDeps } from './sheet'

export const LOG_ICONS: Record<LogKind, string> = {
  attack: 'assets/items/Item__00.png',
  critical: 'assets/ui/critical__icon.png',
  monsterAttack: 'assets/skills/drain.jpg',
  monsterDeath: 'assets/skills/bones.jpg',
  gold: 'assets/ui/hud/gold-coins.png',
  drop: 'assets/items/Item__28.png',
  pickup: 'assets/ui/cursor__pick.png',
  discard: 'assets/items/Item__48.png',
  skill: 'assets/ui/hud/ability-magic.png',
  heal: 'assets/ui/hud/heart-medallion.png',
  levelUp: 'assets/items/Item__33.png',
  npc: 'assets/ui/cursor__talk.png',
  buy: 'assets/items/Item__38.png',
  dungeon: 'assets/items/Item__70.png',
  heroDeath: 'assets/skills/death.jpg',
  victory: 'assets/items/Item__71.png',
}

/** Everything that happened in the current dungeon, newest first. */
export function openQuestLog(deps: PanelDeps, log: QuestLog): void {
  const s = deps.ctrl.getState()
  const q = s.adventure?.quest
  const banner = q && h('div', { class: `quest-banner${questComplete(q) ? ' is-done' : ''}` },
    questComplete(q)
      ? `Quest complete! Return to the captain for ${q.gold} gold`
      : `Active quest: slay ${q.kills}/${q.target} monsters (${q.gold} gold)`,
  )
  const list = h('ol', { class: 'quest-log' }, ...log.entries().map(({ kind, text }) =>
    h('li', { class: `quest-log__entry quest-log__entry--${kind}` },
      h('img', { class: 'quest-log__icon', src: LOG_ICONS[kind], alt: '' }),
      h('span', { class: 'quest-log__text' }, text),
    )))
  const place = isVillage(s.dungeon) ? 'Village' : `Dungeon ${s.dungeon.number}`
  openSheet(deps.root, `Quest log · ${place}`, banner ? h('div', {}, banner, list) : list, { className: 'sheet--log' })
}
