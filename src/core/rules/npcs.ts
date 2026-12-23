import { items, monsters, npcs, skills } from '../../data'
import type { GameEvent, GameState, LogKind, NpcAction, NpcDialog, NpcState, Rng } from '../types'
import { levelUp } from './combat'
import { inventoryFull } from './inventory'

const BOSS_INTERVAL = 6
const MAX_SKILLS = 6
const toast = (text: string, log?: LogKind): GameEvent => (log ? { type: 'toast', text, log } : { type: 'toast', text })

const findNpc = (s: GameState, id: string): NpcState | undefined => s.dungeon.npcs.find((n) => n.id === id)
const hasKey = (s: GameState) => s.player.inventory.some((id) => items[id]?.type === 'key')
const cost = (s: GameState, price: number) => price * Math.min(s.player.level, 5)

function remove(s: GameState, npc: NpcState, escaped: boolean): GameEvent[] {
  s.dungeon.npcs = s.dungeon.npcs.filter((n) => n.id !== npc.id)
  if (s.selection?.kind === 'npc' && s.selection.id === npc.id) s.selection = null
  const ev: GameEvent[] = []
  if (escaped) ev.push(toast(`The ${npc.type} has suddenly escaped.`, 'npc'))
  ev.push({ type: 'npcRemoved', npcId: npc.id })
  return ev
}

function giveItem(s: GameState, itemId: string): GameEvent[] {
  if (inventoryFull(s)) return [toast('Your inventory is full')]
  s.player.inventory.push(itemId)
  return [toast(`Player receive a ${items[itemId].name}`, 'pickup')]
}

function earnExperience(s: GameState): GameEvent[] {
  const p = s.player
  p.exp += npcs.chest.earnExperience
  const ev = [toast('Player gain more experience', 'npc')]
  if (p.exp >= p.nextLevelExp) ev.push(...levelUp(p))
  return ev
}

function necromancerGift(s: GameState, action: string | null, rng: Rng): GameEvent[] {
  const p = s.player
  switch (action) {
    case 'Gold': {
      const n = rng.int(11, 150)
      p.gold += n
      return [toast(`Player receive ${n} gold`, 'gold')]
    }
    case 'Score': {
      const n = rng.int(51, 200)
      p.score += n
      return [toast(`Player receive ${n} points`, 'npc')]
    }
    case 'Potion': return giveItem(s, 'potion')
    case 'Key': return giveItem(s, 'key')
    case 'Fog':
      s.fogEnabled = false
      return [{ type: 'fogChanged' }, toast('All the fog on the map is dissipated', 'npc')]
    default: return []
  }
}

export function talk(s: GameState, npcId: string, rng: Rng): GameEvent[] {
  const npc = findNpc(s, npcId)
  if (!npc) return []
  const dialog = (text: string, options: NpcDialog['options'], highlights?: string[]): GameEvent =>
    ({ type: 'npcDialog', dialog: { npcId, text, options, ...(highlights && { highlights }) } })
  switch (npc.type) {
    case 'necromancer': {
      const entry = rng.pick(npcs.necromancer.types)
      const ev: GameEvent[] = []
      if (s.selection) { s.selection = null; ev.push({ type: 'selected', selection: null }) }
      ev.push(...necromancerGift(s, entry.action, rng))
      ev.push(dialog(entry.dialog, [{ action: 'close', label: 'Accept' }]))
      return ev
    }
    case 'chest': {
      const key = hasKey(s)
      return [dialog(key ? npcs.chest.dialogWithKey : npcs.chest.dialog, key
        ? [{ action: 'breakChest', label: 'Destroy' }, { action: 'openChest', label: 'Open' }]
        : [{ action: 'breakChest', label: 'Destroy' }, { action: 'close', label: 'Close' }])]
    }
    case 'viking': {
      const c = cost(s, npcs.viking.price)
      return [dialog(
        `Hello adventurer. I have some battle techniques that could help you increase your critical chance +3%. For only ${c} gold coins. What do you say?`,
        [{ action: 'payViking', label: 'Teach me', disabled: s.player.gold < c }, { action: 'close', label: 'Maybe later' }],
        ['+3%', `${c} gold coins`],
      )]
    }
    case 'monk': {
      const c = cost(s, npcs.monk.price)
      return [dialog(
        `Hello traveler. I am touring these ancient dungeons in search of adventure. I could restore your skills for only ${c} gold coins. Are you interested?`,
        [{ action: 'payMonk', label: 'Yes', disabled: s.player.gold < c }, { action: 'close', label: 'Maybe later' }],
        [`${c} gold coins`],
      )]
    }
    case 'zombie': {
      const area = s.player.area
      const boss = monsters[`boss_${area}`]?.name ?? 'boss'
      const text = area === 7
        ? `Hello adventurer. It is said that ${BOSS_INTERVAL - 1} floors down, the final boss inhabits, the ${boss}. This is the last challenge. Get all the necessary equipment to defeat this fearsome creature. Be very careful and good luck.`
        : `Hello adventurer. It is said that ${BOSS_INTERVAL - 1} floors down, a powerful monster inhabits, the ${boss}. Get all the necessary equipment to defeat this fearsome creature. Be very careful and good luck.`
      return [dialog(text, [{ action: 'close', label: 'Go away' }], [`${BOSS_INTERVAL - 1} floors down`, boss])]
    }
    case 'merchant': {
      const ev: GameEvent[] = []
      if (s.selection) { s.selection = null; ev.push({ type: 'selected', selection: null }) }
      ev.push({ type: 'shopOpened', npcId })
      return ev
    }
  }
}

export function npcAction(s: GameState, npcId: string, action: NpcAction, rng: Rng): GameEvent[] {
  const npc = findNpc(s, npcId)
  if (!npc) return []
  const p = s.player
  switch (action) {
    case 'close':
      return npc.type === 'necromancer' || npc.type === 'zombie' ? remove(s, npc, true) : []
    case 'breakChest':
      if (npc.type !== 'chest') return []
      return [toast('You hit the chest and explode into pieces along with its contents.', 'npc'), ...remove(s, npc, false)]
    case 'openChest': {
      if (npc.type !== 'chest') return []
      const idx = p.inventory.findIndex((id) => items[id]?.type === 'key')
      if (idx < 0) return []
      p.inventory.splice(idx, 1)
      const reward = rng.int(0, 2)
      const ev: GameEvent[] = []
      if (reward === 0) ev.push(...giveItem(s, rng.pick(npcs.chest.earnItem)))
      else if (reward === 1) {
        p.score += npcs.chest.earnScore
        ev.push(toast(`Player receive ${npcs.chest.earnScore} points`, 'npc'))
      } else ev.push(...earnExperience(s))
      return [...ev, ...remove(s, npc, false)]
    }
    case 'payViking': {
      if (npc.type !== 'viking') return []
      const c = cost(s, npcs.viking.price)
      if (p.gold < c) return []
      p.gold -= c
      p.baseCritical += 0.03
      return [toast('Your critical chance has increased.', 'npc'), ...remove(s, npc, true)]
    }
    case 'payMonk': {
      if (npc.type !== 'monk') return []
      const c = cost(s, npcs.monk.price)
      if (p.gold < c) return []
      p.gold -= c
      for (const slot of p.skills) slot.charges = skills[slot.id].points
      return [toast('Your skills have been restored.', 'npc'), ...remove(s, npc, true)]
    }
    default: return []
  }
}

export function buyItem(s: GameState, npcId: string, itemId: string): GameEvent[] {
  const npc = findNpc(s, npcId)
  const def = items[itemId]
  const at = npc?.items?.indexOf(itemId) ?? -1
  if (!npc || !def || at < 0) return []
  if (inventoryFull(s)) return [toast('Your inventory is full')]
  if (s.player.gold < def.price) return [toast('Insufficient gold')]
  npc.items!.splice(at, 1)
  s.player.gold -= def.price
  s.player.inventory.push(itemId)
  return [toast(`Player bought ${def.name}`, 'buy')]
}

export function buySkill(s: GameState, npcId: string, skillId: string): GameEvent[] {
  const npc = findNpc(s, npcId)
  const def = skills[skillId]
  const at = npc?.skills?.indexOf(skillId) ?? -1
  if (!npc || !def || at < 0) return []
  if (s.player.skills.length >= MAX_SKILLS) return [toast("You can't learn more skills")]
  if (s.player.gold < def.price) return [toast('Insufficient gold')]
  npc.skills!.splice(at, 1)
  s.player.gold -= def.price
  s.player.skills.push({ id: skillId, charges: def.points })
  return [toast(`Player bought ${def.name}`, 'buy')]
}
