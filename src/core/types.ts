export type Dir = 'up' | 'down' | 'left' | 'right'
export interface Pos { r: number; c: number }
export const key = (p: Pos) => `${p.r}_${p.c}`
export type Tile = 0 | 1 | 2 | 3 | 'P' | 'C' | 'U'
export type DungeonTheme = 'cave' | 'crypt' | 'plateau' | 'inferno' | 'swamp'
/** A territory of Campaign Mode. Its name is not always its dungeon theme: see `MAP_THEME`. */
export type CampaignMap = 'village' | 'swamp' | 'crypt' | 'frozen_village' | 'ashen_town' | 'ruins'
export type Theme = DungeonTheme | 'village'
export interface WallSprite { imageWall: string; dotClass: string; diagonalClass: string }
export interface MonsterState { id: string; pos: Pos; kind: string; level: number; damage: number; alive: boolean }
export type NpcType = 'merchant' | 'necromancer' | 'chest' | 'viking' | 'monk' | 'zombie'
  // Adventure Mode villagers (humans, only in the village)
  | 'trainer' | 'mage' | 'healer' | 'shopkeeper' | 'captain'
export interface NpcState { id: string; pos: Pos; type: NpcType; items?: string[]; skills?: string[] }
export interface Dungeon {
  number: number; seed: number; bossId: string | null; theme: Theme
  tiles: Tile[][]; wallSprites: Record<string, WallSprite>
  portal: Pos; playerStart: Pos
  /** Adventure Mode only: cave exit to the village (floor 1) or stairs back up to the previous floor (floor 2+). */
  backPortal?: Pos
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
/**
 * `classic`: one dungeon after another. `adventure`: a village hub, the dungeon is entered and left through portals.
 * `campaign`: Adventure Mode where every floor belongs to one map (theme) until enough kills open the next one.
 */
export type GameMode = 'classic' | 'adventure' | 'campaign'
/** The captain's bounty: slay `target` monsters, then come back for the reward. */
export interface Quest { target: number; kills: number; gold: number; exp: number }
/** Persisted state of a visited dungeon floor in Adventure Mode, so going up and down keeps progress. */
export interface FloorSnapshot {
  dungeon: Dungeon
  discovered: Set<string>
  searched: Map<string, string | null>
  fogEnabled: boolean
}
/** Campaign progress: `order[index]` is the current map; `cleared` once its kills are done, until the hero goes back down. */
export interface CampaignState { order: CampaignMap[]; index: number; kills: number; cleared: boolean }
export interface AdventureState {
  floors: Record<number, FloorSnapshot>
  quest: Quest | null
  questsDone: number
  /** Only in Campaign Mode. */
  campaign?: CampaignState
}
export interface GameState {
  phase: 'playing' | 'dead' | 'won'
  mode: GameMode
  /** Only in Adventure Mode. */
  adventure: AdventureState | null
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
  | 'payHealer' | 'acceptQuest' | 'claimQuest'
export type NpcDialog = {
  npcId: string
  title?: string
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
