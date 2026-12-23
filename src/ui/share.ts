import type { PlayerState } from '../core/types'
import { heroes, items, skills } from '../data'

const GAME_URL = 'https://crazydungeons.andreshaehnel.com.ar'

/** The finished run as a chat message. */
export function runSummary(o: { won: boolean; dungeon: number; player: PlayerState }): string {
  const p = o.player
  const counts = new Map<string, number>()
  for (const id of p.inventory) counts.set(id, (counts.get(id) ?? 0) + 1)
  const inventory = [...counts].map(([id, n]) => (n > 1 ? `${items[id].name} x${n}` : items[id].name))
  return [
    `⚔️ Crazy Dungeons - ${o.won ? 'Victory!' : 'You died'}`,
    `Class: ${heroes[p.classId].name}`,
    `Level: ${p.level} (EXP ${p.exp}/${p.nextLevelExp})`,
    `Dungeon: ${o.dungeon}`,
    `Gold: ${p.gold}`,
    `Score: ${p.score}`,
    `Skills: ${p.skills.map((k) => `${skills[k.id].name} (${k.charges})`).join(', ')}`,
    `Inventory: ${inventory.join(', ') || 'empty'}`,
    `Jugá ahora en ${GAME_URL}`,
  ].join('\n')
}

/** Opens WhatsApp with `text` written; the player picks the chat. */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}
