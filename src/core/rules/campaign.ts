import type { CampaignMap, DungeonTheme, GameEvent, GameState } from '../types'

/** The territories of a campaign, in the order they follow one another (wrapping around from the chosen one). */
export const CAMPAIGN_MAPS: readonly CampaignMap[] = ['village', 'swamp', 'crypt', 'frozen_village', 'ashen_town', 'ruins']
/** Monsters to slay in a territory before the next one opens. */
export const CAMPAIGN_KILLS = 100
export const MAP_NAMES: Record<CampaignMap, string> = {
  village: 'Village', swamp: 'Swamp', crypt: 'Crypt', frozen_village: 'Frozen Village', ashen_town: 'Ashen Town', ruins: 'Ruins',
}
/** Dungeon theme each territory is played on. Frozen Village and Ruins share Plateau. */
export const MAP_THEME: Record<CampaignMap, DungeonTheme> = {
  village: 'cave', swamp: 'swamp', crypt: 'crypt', frozen_village: 'plateau', ashen_town: 'inferno', ruins: 'plateau',
}

export function campaignOrder(start: CampaignMap): CampaignMap[] {
  const i = CAMPAIGN_MAPS.indexOf(start)
  return [...CAMPAIGN_MAPS.slice(i), ...CAMPAIGN_MAPS.slice(0, i)]
}

/** Theme every floor of the current territory must have; undefined outside Campaign Mode. */
export function campaignTheme(s: GameState): DungeonTheme | undefined {
  const c = s.adventure?.campaign
  return c ? MAP_THEME[c.order[c.index]] : undefined
}

export const campaignCleared = (s: GameState): boolean => !!s.adventure?.campaign?.cleared

/** Counts a kill toward the current territory; called by combat when a monster dies. */
export function campaignKill(s: GameState): GameEvent[] {
  const c = s.adventure?.campaign
  if (!c || c.cleared) return []
  c.kills += 1
  if (c.kills < CAMPAIGN_KILLS) return []
  c.cleared = true
  const name = MAP_NAMES[c.order[c.index]]
  if (c.index === c.order.length - 1) {
    s.phase = 'won'
    return [{ type: 'toast', text: `${name} cleared! The campaign is won`, log: 'victory' }, { type: 'victory' }]
  }
  return [{ type: 'toast', text: `${name} cleared! Return to the village to travel on`, log: 'dungeon' }]
}

/** On the way down from the village: a cleared territory gives way to the next one, whose floors start over. */
export function campaignAdvance(s: GameState): GameEvent[] {
  const c = s.adventure?.campaign
  if (!c?.cleared) return []
  c.index += 1
  c.kills = 0
  c.cleared = false
  s.adventure!.floors = {}
  return [{ type: 'toast', text: `Onward to the ${MAP_NAMES[c.order[c.index]]}`, log: 'dungeon' }]
}
