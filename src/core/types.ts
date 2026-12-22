export type Dir = 'up' | 'down' | 'left' | 'right'
export interface Pos { r: number; c: number }
export const key = (p: Pos) => `${p.r}_${p.c}`
export type Tile = 0 | 1 | 2 | 3 | 'P'
export type Theme = 'cave' | 'crypt' | 'plateau' | 'inferno'
export interface WallSprite { imageWall: string; dotClass: string; diagonalClass: string }
export interface MonsterState { id: string; pos: Pos; kind: string; level: number; damage: number; alive: boolean }
export type NpcType = 'merchant' | 'necromancer' | 'chest' | 'viking' | 'monk' | 'zombie'
export interface NpcState { id: string; pos: Pos; type: NpcType; items?: string[]; skills?: string[] }
export interface Dungeon {
  number: number; seed: number; bossId: string | null; theme: Theme
  tiles: Tile[][]; wallSprites: Record<string, WallSprite>
  portal: Pos; playerStart: Pos
  monsters: MonsterState[]; npcs: NpcState[]; items: Record<string, string> // key(pos) -> itemId
  props: Record<string, string> // key(pos) -> id of the scenery that blocks the cell
}
export interface SkillSlot { id: string; charges: number }
export interface PlayerState {
  classId: string; pos: Pos; level: number; exp: number; nextLevelExp: number
  baseHealth: number; baseAttack: number; baseCritical: number
  damage: number; gold: number; score: number; area: number
  skills: SkillSlot[]; inventory: string[] // itemIds, max 10
}
/** Things a hero's passive skill senses through the fog. */
export type Marker = 'monster' | 'npc' | 'exit'
/** The id of a prop is the key of its cell. */
export type Selection = { kind: 'monster' | 'npc' | 'prop'; id: string } | null
export interface GameState {
  phase: 'playing' | 'dead' | 'won'
  player: PlayerState; dungeon: Dungeon
  /** Props already searched in this dungeon, by cell: the item left inside for lack of room, or null when there is nothing left. */
  searched: Map<string, string | null>
  discovered: Set<string>; fogEnabled: boolean; selection: Selection
  /** The player as they entered the current dungeon: what Save writes. */
  entrySnapshot: SaveData | null
}
/** Portable save: the run at the start of the current dungeon. `area` is the value before the boss increment. */
export interface SaveData {
  v: 1; classId: string; level: number; exp: number; nextLevelExp: number
  baseHealth: number; baseAttack: number; baseCritical: number
  damage: number; gold: number; score: number; area: number
  skills: SkillSlot[]; inventory: string[]; dungeonNumber: number; dungeonSeed: number
}
export type NpcAction = 'close' | 'openChest' | 'breakChest' | 'payViking' | 'payMonk' | 'openShop'
export type NpcDialog = {
  npcId: string
  text: string
  /** Fragments of `text` worth standing out (prices, names…). */
  highlights?: string[]
  options: { action: NpcAction; label: string; disabled?: boolean }[]
}
/** What a quest log entry is about; the UI picks its icon from this. */
export type LogKind =
  | 'attack' | 'critical' | 'monsterAttack' | 'monsterDeath' | 'gold' | 'drop' | 'pickup' | 'discard'
  | 'skill' | 'heal' | 'levelUp' | 'npc' | 'buy' | 'dungeon' | 'heroDeath' | 'victory'
export type GameEvent =
  | { type: 'moved'; from: Pos; to: Pos } | { type: 'bumped'; dir: Dir }
  | { type: 'selected'; selection: Selection }
  /** `skill`: id of the skill the hit or the healing came from; absent for basic attacks and potions. */
  | { type: 'damageDealt'; monsterId: string; amount: number; critical: boolean; skill?: string }
  | { type: 'playerDamaged'; amount: number; monsterId?: string } | { type: 'healed'; amount: number; skill?: string }
  | { type: 'monsterDied'; monsterId: string } | { type: 'itemDropped'; itemId: string; pos: Pos; monsterId: string }
  | { type: 'itemDiscarded'; itemId: string }
  | { type: 'itemPicked'; itemId: string; pos: Pos } | { type: 'levelUp'; level: number }
  | { type: 'fogChanged' } | { type: 'dungeonEntered' }
  | { type: 'npcDialog'; dialog: NpcDialog } | { type: 'npcRemoved'; npcId: string }
  | { type: 'shopOpened'; npcId: string }
  /** Without `itemId` nor `gold`, there was nothing. */
  | { type: 'propSearched'; pos: Pos; itemId?: string; gold?: number }
  /** `log`: the toast also goes to the quest log, as that kind. */
  | { type: 'toast'; text: string; log?: LogKind } | { type: 'stateChanged' }
  | { type: 'gameOver' } | { type: 'victory' }
export interface Rng { next(): number; int(min: number, max: number): number; pick<T>(a: readonly T[]): T; seed(): number }
