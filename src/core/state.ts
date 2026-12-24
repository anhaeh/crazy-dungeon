import { heroes, skills } from '../data'
import { generateDungeon } from './dungeon/generate'
import { CAVE_RETURN, generateVillage, isVillage } from './dungeon/village'
import { campaignOrder, campaignTheme } from './rules/campaign'
import { MAX_AREA, snapshot } from './save'
import { key } from './types'
import type { CampaignMap, Dungeon, GameEvent, GameMode, GameState, Marker, PlayerState, Pos, Rng, SaveData } from './types'

/** `map`: the first territory of a Campaign (ignored in the other modes). */
export function newGame(classId: string, rng: Rng, mode: GameMode = 'classic', map: CampaignMap = 'village'): GameState {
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
  if (mode !== 'classic') {
    const s = blankState(player, mode)
    s.adventure = { floors: {}, quest: null, questsDone: 0 }
    if (mode === 'campaign') s.adventure.campaign = { order: campaignOrder(map), index: 0, kills: 0, cleared: false }
    enterVillage(s, rng.seed())
    return s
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

function blankState(player: PlayerState, mode: GameMode): GameState {
  return {
    phase: 'playing', mode, adventure: null, player,
    discovered: new Set<string>(), searched: new Map<string, string | null>(),
    fogEnabled: true, selection: null, entrySnapshot: null,
  } as unknown as GameState
}

function start(player: PlayerState, number: number, seed: number): GameState {
  const s = blankState(player, 'classic')
  enterDungeon(s, number, seed)
  return s
}

/** Saves the current Adventure Mode dungeon floor so climbing back up/down keeps its progress. */
function saveAdventureFloor(s: GameState): void {
  if (!s.adventure || !s.dungeon || isVillage(s.dungeon)) return
  s.adventure.floors[s.dungeon.number] = {
    dungeon: s.dungeon,
    discovered: s.discovered,
    searched: s.searched,
    fogEnabled: s.fogEnabled,
  }
}

/** A walkable cell next to `anchor` with no monster, NPC, prop, or portal on it; falls back to `anchor`. */
function adjacentLanding(d: Dungeon, anchor: Pos): Pos {
  const dirs: Pos[] = [
    { r: anchor.r + 1, c: anchor.c }, { r: anchor.r - 1, c: anchor.c },
    { r: anchor.r, c: anchor.c + 1 }, { r: anchor.r, c: anchor.c - 1 },
  ]
  for (const p of dirs) {
    const t = d.tiles[p.r]?.[p.c]
    if (t === undefined || t === 1 || t === 'P' || t === 'C' || t === 'U') continue
    if (d.props[key(p)]) continue
    if (d.monsters.some((m) => m.alive && m.pos.r === p.r && m.pos.c === p.c)) continue
    if (d.npcs.some((n) => n.pos.r === p.r && n.pos.c === p.c)) continue
    return p
  }
  return { ...anchor }
}

/** Adventure Mode: enter (or return to) the village hub. `fromCave` lands right outside the cave mouth. */
export function enterVillage(s: GameState, seed: number, fromCave = false): GameEvent[] {
  saveAdventureFloor(s)
  const p = s.player
  s.dungeon = generateVillage({ learnedSkills: p.skills.map((k) => k.id), seed })
  s.entrySnapshot = null // saves only cover Classic runs for now
  p.pos = fromCave ? { ...CAVE_RETURN } : { ...s.dungeon.playerStart }
  s.discovered = new Set()
  s.searched = new Map()
  s.fogEnabled = false
  s.selection = null
  return [{ type: 'dungeonEntered' }, { type: 'toast', text: fromCave ? 'Returned to the village' : 'Welcome to the village' }]
}

/** Picks a free cell near `d.playerStart` backed by a wall (preferring a north wall) for the stairs going up. */
function pickWallStairs(d: Dungeon): Pos {
  const taken = new Set([
    key(d.portal),
    ...d.npcs.map((n) => key(n.pos)),
    ...d.monsters.map((m) => key(m.pos)),
    ...Object.keys(d.props),
    ...Object.keys(d.items),
  ])
  const free = (p: Pos) => {
    const t = d.tiles[p.r]?.[p.c]
    return t !== undefined && t !== 1 && t !== 'P' && !taken.has(key(p))
  }
  // BFS from playerStart so we stay in the starting room (or south chamber of boss rooms)
  const seen = new Set([key(d.playerStart)])
  const queue: Pos[] = [d.playerStart]
  let anyWall: Pos | null = null
  while (queue.length) {
    const p = queue.shift()!
    if (free(p)) {
      if (d.tiles[p.r - 1]?.[p.c] === 1) return p
      if (!anyWall && [[1, 0], [0, -1], [0, 1]].some(([dr, dc]) => d.tiles[p.r + dr]?.[p.c + dc] === 1)) anyWall = p
    }
    for (const [dr, dc] of [[-1, 0], [0, -1], [0, 1], [1, 0]]) {
      const q = { r: p.r + dr, c: p.c + dc }
      const k = key(q)
      if (seen.has(k) || !free(q)) continue
      seen.add(k)
      queue.push(q)
    }
  }
  return anyWall ?? { ...d.playerStart }
}

/**
 * Adventure Mode: move into floor `number`, preserving visited floors.
 * Every dungeon floor gets stairs up (`'U'`) placed against a wall (returning to the village from floor 1,
 * or to floor `number - 1` from deeper floors).
 */
export function enterAdventureFloor(s: GameState, number: number, arrival: 'fromAbove' | 'fromBelow', rng: Rng): GameEvent[] {
  if (!s.adventure) return enterDungeon(s, number, rng.seed())
  saveAdventureFloor(s)
  const p = s.player
  const existing = s.adventure.floors[number]
  if (existing) {
    s.dungeon = existing.dungeon
    s.discovered = existing.discovered
    s.searched = existing.searched
    s.fogEnabled = existing.fogEnabled
  } else {
    const d = generateDungeon({
      number, area: p.area, playerLevel: p.level, learnedSkills: p.skills.map((k) => k.id), seed: rng.seed(), themed: true,
      theme: campaignTheme(s),
    })
    d.backPortal = pickWallStairs(d)
    d.tiles[d.backPortal.r][d.backPortal.c] = 'U'
    s.dungeon = d
    if (number % 6 === 0) p.area = Math.min(MAX_AREA, p.area + 1)
    s.discovered = new Set()
    s.searched = new Map()
    s.fogEnabled = true
  }
  s.entrySnapshot = null
  const anchor = arrival === 'fromBelow' ? s.dungeon.portal : (s.dungeon.backPortal ?? s.dungeon.playerStart)
  p.pos = adjacentLanding(s.dungeon, anchor)
  s.selection = null
  revealAround(s)
  return [{ type: 'dungeonEntered' }, { type: 'toast', text: `Dungeon ${s.dungeon.number}` }]
}

export function enterDungeon(s: GameState, number: number, seed: number): GameEvent[] {
  const p = s.player
  s.dungeon = generateDungeon({
    number, area: p.area, playerLevel: p.level, learnedSkills: p.skills.map((k) => k.id), seed,
  })
  s.entrySnapshot = s.mode === 'classic' ? snapshot(s) : null // saves only cover Classic runs for now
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
