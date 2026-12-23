import { items, monsters, npcs, skills } from '../../data'
import { VILLAGE } from '../dungeon/village'
import { enterDungeon, enterVillage } from '../state'
import { PORTAL_ID } from '../types'
import type { GameEvent, GameState, LogKind, NpcAction, NpcDialog, NpcState, Rng } from '../types'
import { levelUp } from './combat'
import { inventoryFull } from './inventory'
import { nextQuest, questComplete } from './quest'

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
    case 'merchant':
    case 'shopkeeper':
    case 'trainer': {
      const ev: GameEvent[] = []
      if (s.selection) { s.selection = null; ev.push({ type: 'selected', selection: null }) }
      ev.push({ type: 'shopOpened', npcId })
      return ev
    }
    case 'healer': {
      const c = cost(s, npcs.healer.price)
      if (!needsHealing(s))
        return [dialog('You look in good health, traveler. Come back to me if the dungeon leaves you hurt.', [{ action: 'close', label: 'Thanks' }])]
      return [dialog(
        `Those wounds look bad. For ${c} gold coins I can heal you and restore your skills. Shall I?`,
        [{ action: 'payHealer', label: 'Heal me', disabled: s.player.gold < c }, { action: 'close', label: 'Maybe later' }],
        [`${c} gold coins`, 'heal you', 'restore your skills'],
      )]
    }
    case 'captain': {
      const q = s.adventure?.quest
      if (!s.adventure) return []
      if (!q) {
        const next = nextQuest(s.adventure.questsDone)
        return [dialog(
          `Monsters keep crawling up from the dungeon under our village. Slay ${next.target} of them and I will pay you ${next.gold} gold coins.`,
          [{ action: 'acceptQuest', label: 'Accept' }, { action: 'close', label: 'Not now' }],
          [`${next.target} of them`, `${next.gold} gold coins`],
        )]
      }
      if (!questComplete(q))
        return [dialog(`You have slain ${q.kills} of ${q.target} monsters. Come back when the job is done.`,
          [{ action: 'close', label: 'On my way' }], [`${q.kills} of ${q.target}`])]
      return [dialog(
        `Well done, adventurer! The village is safer thanks to you. Here are your ${q.gold} gold coins and ${q.exp} experience.`,
        [{ action: 'claimQuest', label: 'Claim reward' }],
        [`${q.gold} gold coins`, `${q.exp} experience`],
      )]
    }
  }
}

const needsHealing = (s: GameState) =>
  s.player.damage > 0 || s.player.skills.some((k) => k.charges < skills[k.id].points)

/** Adventure Mode: stepping on a dungeon portal asks whether to go deeper or back to the village. */
export function portalDialog(s: GameState): GameEvent {
  const next = s.dungeon.number + 1
  return {
    type: 'npcDialog',
    dialog: {
      npcId: PORTAL_ID,
      title: 'Portal',
      text: `The portal hums under your feet. Descend to floor ${next}, or return to the village? Next time you enter the dungeon you will start on floor ${next}.`,
      highlights: [`floor ${next}`, 'the village'],
      options: [{ action: 'returnToVillage', label: 'Village' }, { action: 'descend', label: 'Descend' }],
    },
  }
}

function portalAction(s: GameState, action: NpcAction, rng: Rng): GameEvent[] {
  const d = s.dungeon
  const p = s.player.pos
  const onPortal = p.r === d.portal.r && p.c === d.portal.c
  if (!s.adventure || s.phase !== 'playing' || d.number === VILLAGE || !onPortal) return []
  if (action === 'descend') return enterDungeon(s, d.number + 1, rng.seed())
  if (action === 'returnToVillage') {
    s.adventure.nextFloor = d.number + 1
    return enterVillage(s, rng.seed())
  }
  return []
}

export function npcAction(s: GameState, npcId: string, action: NpcAction, rng: Rng): GameEvent[] {
  if (npcId === PORTAL_ID) return portalAction(s, action, rng)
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
    case 'payHealer': {
      if (npc.type !== 'healer' || !needsHealing(s)) return []
      const c = cost(s, npcs.healer.price)
      if (p.gold < c) return []
      p.gold -= c
      const amount = p.damage
      p.damage = 0
      for (const slot of p.skills) slot.charges = skills[slot.id].points
      const ev: GameEvent[] = amount > 0 ? [{ type: 'healed', amount }] : []
      return [...ev, toast('Your wounds are healed and your skills restored.', 'heal')]
    }
    case 'acceptQuest': {
      const adv = s.adventure
      if (npc.type !== 'captain' || !adv || adv.quest) return []
      adv.quest = nextQuest(adv.questsDone)
      return [toast(`New quest: slay ${adv.quest.target} monsters in the dungeon`, 'npc')]
    }
    case 'claimQuest': {
      const adv = s.adventure
      const q = adv?.quest
      if (npc.type !== 'captain' || !adv || !q || !questComplete(q)) return []
      adv.quest = null
      adv.questsDone += 1
      p.gold += q.gold
      p.exp += q.exp
      const ev = [toast(`Quest reward: ${q.gold} gold and ${q.exp} experience`, 'gold')]
      if (p.exp >= p.nextLevelExp) ev.push(...levelUp(p))
      return ev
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
