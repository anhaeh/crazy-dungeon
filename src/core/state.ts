import { heroes, skills } from '../data'
import { generateDungeon } from './dungeon/generate'
import { snapshot } from './save'
import { key } from './types'
import type { GameEvent, GameState, Marker, PlayerState, Pos, Rng, SaveData } from './types'

export function newGame(classId: string, rng: Rng): GameState {
  const hero = heroes[classId]
  if (!hero) throw new Error(`Unknown class: ${classId}`)
  const player: PlayerState = {
    classId, pos: { r: 0, c: 0 }, level: 1, exp: 0, nextLevelExp: 5,
    baseHealth: hero.initialStats.health, baseAttack: hero.initialStats.attack,
    baseCritical: hero.initialStats.critical,
    damage: 0, gold: 0, score: 0, area: 1,
    skills: hero.skills.map((id) => ({ id, charges: skills[id].points })),
    inventory: [],
  }
  return start(player, 1, rng.seed())
}

/** Rebuilds a run from a save: the player as they entered the dungeon, in that dungeon regenerated from its seed. */
export function loadGame(d: SaveData): GameState {
  const player: PlayerState = {
    classId: d.classId, pos: { r: 0, c: 0 }, level: d.level, exp: d.exp, nextLevelExp: d.nextLevelExp,
    baseHealth: d.baseHealth, baseAttack: d.baseAttack, baseCritical: d.baseCritical,
    damage: d.damage, gold: d.gold, score: d.score, area: d.area,
    skills: d.skills.map((k) => ({ ...k })), inventory: [...d.inventory],
  }
  return start(player, d.dungeonNumber, d.dungeonSeed)
}

function start(player: PlayerState, number: number, seed: number): GameState {
  const s = { phase: 'playing', player, discovered: new Set<string>(), searched: new Map<string, string | null>(), fogEnabled: true, selection: null, entrySnapshot: null } as unknown as GameState
  enterDungeon(s, number, seed)
  return s
}

export function enterDungeon(s: GameState, number: number, seed: number): GameEvent[] {
  const p = s.player
  s.dungeon = generateDungeon({
    number, area: p.area, playerLevel: p.level, learnedSkills: p.skills.map((k) => k.id), seed,
  })
  s.entrySnapshot = snapshot(s) // before the boss area increment, so a load regenerates the same room
  if (number % 6 === 0) p.area += 1
  p.pos = { ...s.dungeon.playerStart }
  s.discovered = new Set()
  s.searched = new Map()
  s.fogEnabled = true
  s.selection = null
  revealAround(s)
  return [{ type: 'dungeonEntered' }, { type: 'toast', text: `Begin dungeon ${s.dungeon.number}` }]
}

export function revealAround(s: GameState): void {
  const { r, c } = s.player.pos
  for (let dr = -2; dr <= 2; dr++)
    for (let dc = -2; dc <= 2; dc++)
      if (Math.abs(dr) * Math.abs(dc) < 4) s.discovered.add(key({ r: r + dr, c: c + dc }))
}

/** What the hero's passive senses in a cell still covered by the fog. */
export function passiveHint(s: GameState, p: Pos): Marker | null {
  if (!s.fogEnabled || s.discovered.has(key(p))) return null
  const marker = heroes[s.player.classId].passiveSkills[0].marker
  const d = s.dungeon
  const here = (q: Pos) => q.r === p.r && q.c === p.c
  if (marker === 'exit' && here(d.portal)) return 'exit'
  if (marker === 'npc' && d.npcs.some((n) => here(n.pos))) return 'npc'
  if (marker === 'monster' && d.monsters.some((m) => m.alive && here(m.pos))) return 'monster'
  return null
}
