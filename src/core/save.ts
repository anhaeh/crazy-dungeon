import { heroes, items, skills } from '../data'
import { INVENTORY_MAX } from './rules/inventory'
import { stats } from './stats'
import type { GameState, SaveData } from './types'

export type { SaveData }

export const SAVE_VERSION = 1
const MAX_SKILLS = 6
/** boss_7 (dungeon 42) ends the run, so no save is ever taken past it. */
export const LAST_DUNGEON = 42
/** The last area: its boss is boss_7, and there is none after it. */
export const MAX_AREA = 7
/** Far above what 42 dungeons of kills can reach (level L needs 5·L(L-1)/2 kills in total). */
export const MAX_LEVEL = 100
/** Area in which dungeon `n` is generated: +1 after each boss room (every 6th), starting at 1. */
export const areaOf = (n: number): number => Math.ceil(n / 6)
const MAX_CODE_LENGTH = 4000

/** Why a code was rejected: unreadable/tampered/invalid (`corrupt`) or written by another format version (`version`). */
export class SaveError extends Error {
  constructor(readonly reason: 'corrupt' | 'version') {
    super(reason === 'version' ? 'Save from another version' : 'Invalid save code')
    this.name = 'SaveError'
  }
}

/** Save data for the dungeon `s` has just entered (called by enterDungeon before the boss area increment). */
export function snapshot(s: GameState): SaveData {
  const p = s.player
  return {
    v: SAVE_VERSION, classId: p.classId, level: p.level, exp: p.exp, nextLevelExp: p.nextLevelExp,
    baseHealth: p.baseHealth, baseAttack: p.baseAttack, baseCritical: p.baseCritical,
    damage: p.damage, gold: p.gold, score: p.score, area: p.area,
    skills: p.skills.map((k) => ({ ...k })), inventory: [...p.inventory],
    dungeonNumber: s.dungeon.number, dungeonSeed: s.dungeon.seed,
  }
}

// Compact wire form: a JSON array in this field order (keys would cost ~150 bytes before compression).
type Wire = [number, string, number, number, number, number, number, number, number, number, number, number,
  [string, number][], string[], number, number]

const toWire = (d: SaveData): Wire => [
  d.v, d.classId, d.level, d.exp, d.nextLevelExp, d.baseHealth, d.baseAttack, d.baseCritical,
  d.damage, d.gold, d.score, d.area, d.skills.map((k) => [k.id, k.charges]), d.inventory, d.dungeonNumber, d.dungeonSeed,
]

/** JSON → deflate-raw → base64url, then `.` and the CRC32 (8 hex) of the compressed bytes. */
export async function encodeSave(d: SaveData): Promise<string> {
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(toWire(d))), new CompressionStream('deflate-raw'))
  return `${toBase64Url(bytes)}.${crc32(bytes).toString(16).padStart(8, '0')}`
}

/** Inverse of encodeSave. Codes are user input: throws SaveError for anything that is not a valid save. */
export async function decodeSave(code: string): Promise<SaveData> {
  const m = /^([A-Za-z0-9_-]+)\.([0-9a-f]{8})$/.exec(code.trim())
  if (!m || code.length > MAX_CODE_LENGTH) throw new SaveError('corrupt')
  const bytes = fromBase64Url(m[1])
  if (!bytes || crc32(bytes) !== parseInt(m[2], 16)) throw new SaveError('corrupt')
  let wire: unknown
  try {
    wire = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await pipe(bytes, new DecompressionStream('deflate-raw'))))
  } catch {
    throw new SaveError('corrupt')
  }
  if (!Array.isArray(wire)) throw new SaveError('corrupt')
  if (wire[0] !== SAVE_VERSION) throw new SaveError(typeof wire[0] === 'number' ? 'version' : 'corrupt')
  const d = fromWire(wire)
  if (!d) throw new SaveError('corrupt')
  return d
}

const num = (x: unknown, min: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min
const int = (x: unknown, min: number): x is number => num(x, min) && Number.isSafeInteger(x)
const str = (x: unknown): x is string => typeof x === 'string'

/** Rebuilds SaveData from an untrusted array, or null if any field is out of shape. */
function fromWire(w: unknown[]): SaveData | null {
  if (w.length !== 16) return null
  const [, classId, level, exp, nextLevelExp, baseHealth, baseAttack, baseCritical,
    damage, gold, score, area, sk, inventory, dungeonNumber, dungeonSeed] = w
  if (!str(classId) || !Object.hasOwn(heroes, classId)) return null
  if (!int(level, 1) || !int(exp, 0) || !int(nextLevelExp, 1) || !int(baseHealth, 1) || !int(baseAttack, 0)
    || !num(baseCritical, 0) || !int(damage, 0) || !int(gold, 0) || !int(score, 0) || !int(area, 1)
    || !int(dungeonNumber, 1) || !int(dungeonSeed, 0)) return null
  // Invariants of state.ts/combat.ts: the save is the state on entering `dungeonNumber`, before its boss increment.
  if (dungeonNumber > LAST_DUNGEON || area !== areaOf(dungeonNumber)) return null
  if (level > MAX_LEVEL || nextLevelExp !== 5 * level || exp >= nextLevelExp) return null
  if (!Array.isArray(inventory) || inventory.length > INVENTORY_MAX
    || !inventory.every((id) => str(id) && Object.hasOwn(items, id))) return null
  if (!Array.isArray(sk) || sk.length > MAX_SKILLS
    || !sk.every((k) => Array.isArray(k) && k.length === 2 && str(k[0]) && Object.hasOwn(skills, k[0])
      && int(k[1], 0) && k[1] <= skills[k[0]].points)
    || new Set(sk.map((k) => (k as [string])[0])).size !== sk.length) return null
  const d: SaveData = {
    v: SAVE_VERSION, classId, level, exp, nextLevelExp, baseHealth, baseAttack, baseCritical,
    damage, gold, score, area,
    skills: (sk as [string, number][]).map(([id, charges]) => ({ id, charges })),
    inventory: inventory as string[], dungeonNumber, dungeonSeed,
  }
  // A save never holds a dead hero (equipped items count toward max health).
  if (damage >= stats({ ...d, pos: { r: 0, c: 0 } }).maxHealth) return null
  return d
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(s: string): Uint8Array | null {
  if (s.length % 4 === 1) return null
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
    return Uint8Array.from(bin, (c) => c.charCodeAt(0))
  } catch {
    return null
  }
}

let crcTable: Uint32Array | undefined
/** CRC-32 (IEEE 802.3, as in zip/png). */
export function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      crcTable[n] = c >>> 0
    }
  }
  let crc = 0xffffffff
  for (const b of bytes) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}
