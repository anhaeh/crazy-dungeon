import { heroes, skills } from '../data'
import { generateDungeon } from './dungeon/generate'
import { key } from './types'
import type { GameEvent, GameState, PlayerState, Pos, Rng } from './types'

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
  const s = { phase: 'playing', player, discovered: new Set<string>(), fogEnabled: true, selection: null, entrySnapshot: null } as unknown as GameState
  enterDungeon(s, 1, rng.seed())
  return s
}

export function enterDungeon(s: GameState, number: number, seed: number): GameEvent[] {
  const p = s.player
  const snapshot = { player: structuredClone(p), number, seed }
  s.dungeon = generateDungeon({
    number, area: p.area, playerLevel: p.level, learnedSkills: p.skills.map((k) => k.id), seed,
  })
  if (number % 6 === 0) p.area += 1
  p.pos = { ...s.dungeon.playerStart }
  s.discovered = new Set()
  s.fogEnabled = true
  s.selection = null
  s.entrySnapshot = snapshot
  revealAround(s)
  return [{ type: 'dungeonEntered' }, { type: 'toast', text: `Begin dungeon ${s.dungeon.number}` }]
}

export function revealAround(s: GameState): void {
  const { r, c } = s.player.pos
  for (let dr = -2; dr <= 2; dr++)
    for (let dc = -2; dc <= 2; dc++)
      if (Math.abs(dr) * Math.abs(dc) < 4) s.discovered.add(key({ r: r + dr, c: c + dc }))
}

export function passiveHint(s: GameState, p: Pos): string {
  if (!s.fogEnabled || s.discovered.has(key(p))) return ''
  const letter = heroes[s.player.classId].passiveSkills[0].mapLetter
  const d = s.dungeon
  const here = (q: Pos) => q.r === p.r && q.c === p.c
  if (letter === 'E' && here(d.portal)) return 'E'
  if (letter === 'N' && d.npcs.some((n) => here(n.pos))) return 'N'
  if (letter === 'M' && d.monsters.some((m) => m.alive && here(m.pos))) return 'M'
  return ''
}
