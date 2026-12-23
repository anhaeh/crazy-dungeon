import { props } from '../../data'
import { createRng } from '../rng'
import { key } from '../types'
import type { Dungeon, Pos } from '../types'

const CELLS_PER_PROP = 20
const MIN_PROPS = 2
const GAP = 2 // tiles from one prop to the next, diagonals included
const AWAY_FROM_WALLS = 0.3 // chance of accepting a cell in the middle of a room
const TALL_AT_WALL = 0.6
/** Own sequence, so props don't shift the rolls that place everything else (saves only keep the seed). */
const SEED_MASK = 0x5ce7e4

/** The eight cells around one, in circle order: each touches the next. Odd ones share a side with the centre. */
const AROUND = [[-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1]] as const
const SIDES = AROUND.filter((_, i) => i % 2)

/**
 * True when the cells next to `p` stay connected to each other around it, so blocking `p` can't cut the
 * map in two nor make anyone unreachable.
 */
export function canBlock(p: Pos, walkable: (q: Pos) => boolean): boolean {
  const open = AROUND.map(([r, c]) => walkable({ r: p.r + r, c: p.c + c }))
  if (open.every(Boolean)) return true
  const start = open.indexOf(false)
  let stretches = 0 // of open cells with one that shares a side
  let counted = false
  for (let i = 1; i <= AROUND.length; i++) {
    const at = (start + i) % AROUND.length
    if (!open[at]) counted = false
    else if (at % 2 && !counted) { counted = true; stretches++ }
  }
  return stretches <= 1
}

/** Chooses where the scenery with volume stands: id of the prop by cell. It blocks the way like a wall. */
export function placeProps(d: Omit<Dungeon, 'props'>): Record<string, string> {
  const rng = createRng(d.seed ^ SEED_MASK)
  const out: Record<string, string> = {}
  const isWall = (r: number, c: number) => d.tiles[r]?.[c] === 1
  const npcs = new Set(d.npcs.map((n) => key(n.pos)))
  const monsters = new Set(d.monsters.map((m) => key(m.pos)))
  const near = (p: Pos, q: Pos, tiles: number) => Math.max(Math.abs(p.r - q.r), Math.abs(p.c - q.c)) <= tiles
  const walkable = (p: Pos) => {
    const tile = d.tiles[p.r]?.[p.c]
    return tile !== undefined && tile !== 1 && !out[key(p)] && !npcs.has(key(p))
  }
  /** Going round it must not need killing a monster either. */
  const peaceful = (p: Pos) => walkable(p) && !monsters.has(key(p))
  const used = new Map<string, number>()
  const choose = (kinds: typeof props[keyof typeof props]) => {
    const least = Math.min(...kinds.map((k) => used.get(k.id) ?? 0))
    return rng.pick(kinds.filter((k) => (used.get(k.id) ?? 0) === least)).id
  }

  const cells = d.tiles.flatMap((row, r) => row.flatMap((tile, c) => (tile === 0 ? [{ p: { r, c }, by: rng.next() }] : [])))
  let left = Math.max(MIN_PROPS, Math.round(cells.length / CELLS_PER_PROP))
  for (const { p } of cells.sort((a, b) => a.by - b.by)) {
    if (!left) break
    if (!peaceful(p) || d.items[key(p)] || near(p, d.playerStart, 1) || near(p, d.portal, 1)) continue
    if (d.npcs.some((n) => near(p, n.pos, 1))) continue
    if (Object.keys(out).some((k) => { const [r, c] = k.split('_').map(Number); return near(p, { r, c }, GAP - 1) })) continue
    if (!SIDES.some(([r, c]) => isWall(p.r + r, p.c + c)) && rng.next() > AWAY_FROM_WALLS) continue
    if (!canBlock(p, walkable) || !canBlock(p, peaceful)) continue
    // Only a wall behind: a tall one would hide whoever stood there.
    const tall = isWall(p.r - 1, p.c) && rng.next() < TALL_AT_WALL
    const id = choose(props[d.theme].filter((k) => k.tall === tall))
    used.set(id, (used.get(id) ?? 0) + 1)
    out[key(p)] = id
    left--
  }
  return out
}
