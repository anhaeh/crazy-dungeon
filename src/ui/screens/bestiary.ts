import type { Dir, DungeonTheme } from '../../core/types'
import { monsters, type MonsterDef } from '../../data'
import { WALK_ROWS } from '../../game/render/hero-pose'
import { MONSTER_ATTACKS, monsterAttackFrame, TURN_ROWS } from '../../game/render/monster-pose'
import type { SheetInfo } from '../../game/scenes/BootScene'
import { h } from '../dom'
import { introButton, mountScreen } from './main-menu'

export type BestiaryFilter = 'all' | DungeonTheme | 'boss'
export type BestiaryAction = 'idle' | 'attack' | 'death'

export interface BestiaryOptions {
  onBack(): void
  /** Optional preloaded sprite manifest (injectable for tests; fetched from `/assets/sprites/manifest.json` otherwise). */
  manifest?: Record<string, SheetInfo>
}

export const HABITAT_LABELS: Record<DungeonTheme, string> = {
  cave: 'Cave',
  crypt: 'Crypt',
  plateau: 'Plateau',
  inferno: 'Inferno',
  swamp: 'Swamp',
}

const FILTERS: readonly { id: BestiaryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'cave', label: 'Cave' },
  { id: 'crypt', label: 'Crypt' },
  { id: 'plateau', label: 'Plateau' },
  { id: 'inferno', label: 'Inferno' },
  { id: 'swamp', label: 'Swamp' },
  { id: 'boss', label: 'Bosses' },
]

const DIRS: readonly { id: Dir; arrow: string; label: string }[] = [
  { id: 'down', arrow: '↓', label: 'Front' },
  { id: 'left', arrow: '←', label: 'Left' },
  { id: 'right', arrow: '→', label: 'Right' },
  { id: 'up', arrow: '↑', label: 'Back' },
]

const ACTIONS: readonly { id: BestiaryAction; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'attack', label: 'Attack' },
  { id: 'death', label: 'Death' },
]

export const isBossId = (id: string) => id.startsWith('boss_')

export function filterMonsters(filter: BestiaryFilter): [string, MonsterDef][] {
  const entries = Object.entries(monsters)
  if (filter === 'all') return entries
  if (filter === 'boss') return entries.filter(([id]) => isBossId(id))
  return entries.filter(([, def]) => (def.habitats as readonly string[]).includes(filter))
}

export interface SpriteSpec {
  url: string
  frameWidth: number
  frameHeight: number
  frames: number
  durations: readonly number[]
  /** Vertical strip (`sx = 0, sy = f * h`) vs horizontal row in a grid (`sx = f * w, sy = row * h`). */
  vertical: boolean
  row: number
}

/** Earlier sprites no longer used in the game, kept to compare in the bestiary: monster id → its old versions. */
export const SPRITE_VERSIONS: Record<string, readonly { label: string; image: string }[]> = Object.fromEntries(
  ['malign_crocodile', 'dark_basilisk', 'tormented_slime_green', 'tormented_slime_amber', 'tormented_slime_purple', 'lizardman', 'scaled_serpent', 'tar_cobra']
    .filter((id) => monsters[id])
    .map((id) => [id, ['V1', 'V2'].map((v) => ({ label: v, image: `${monsters[id].image}${v}` }))]),
)

/** Resolves the exact sheet URL, frame size, row and timing for a monster pose. `timing`: image whose attack timings to use. */
export function spriteSpec(
  image: string, action: BestiaryAction, dir: Dir, manifest: Record<string, SheetInfo>, timing = image,
): SpriteSpec | null {
  const base = manifest[`monsters/${image}`]
  if (!base) return null
  if (action === 'death') {
    const d = manifest[`monsters/${image}_death`]
    if (!d) return null
    return { url: `/${d.url}`, frameWidth: d.frameWidth, frameHeight: d.frameHeight, frames: d.frames, durations: d.durations, vertical: true, row: 0 }
  }
  if (action === 'attack') {
    const atk = MONSTER_ATTACKS.find((a) => a.image === timing)
    if (!atk) return null
    const { frameWidth, frameHeight } = monsterAttackFrame(base)
    return {
      url: `/assets/monsters/${image}_attack.png`,
      frameWidth, frameHeight,
      frames: atk.ms.length, durations: atk.ms,
      vertical: false, row: Math.max(0, WALK_ROWS.indexOf(dir)),
    }
  }
  if (dir === 'down') {
    return { url: `/${base.url}`, frameWidth: base.frameWidth, frameHeight: base.frameHeight, frames: base.frames, durations: base.durations, vertical: true, row: 0 }
  }
  const turnRow = TURN_ROWS.indexOf(dir)
  if (turnRow < 0) return null
  return {
    url: `/assets/monsters/${image}_turn.png`,
    frameWidth: base.frameWidth, frameHeight: base.frameHeight,
    frames: base.frames, durations: base.durations,
    vertical: false, row: turnRow,
  }
}

const gothicButton = (label: string, fn: () => void) => {
  const b = introButton(label, fn)
  b.classList.add('gothic-btn')
  return b
}

const stat = (cls: string, src: string, label: string, value: string) =>
  h('span', { class: `class-select__stat class-select__stat--${cls}` }, h('img', { src, alt: '' }), `${label} ${value}`)

const imageCache = new Map<string, HTMLImageElement>()
function loadImage(url: string, onLoad: () => void): HTMLImageElement {
  let img = imageCache.get(url)
  if (!img) {
    img = new Image()
    img.src = url
    imageCache.set(url, img)
  }
  if (!img.complete) img.addEventListener('load', onLoad, { once: true })
  return img
}

let cachedManifest: Record<string, SheetInfo> | null = null
async function fetchManifest(): Promise<Record<string, SheetInfo>> {
  if (cachedManifest) return cachedManifest
  try {
    const res = await fetch('/assets/sprites/manifest.json')
    if (res.ok) return cachedManifest = await res.json() as Record<string, SheetInfo>
  } catch { /* ignore in offline/test environments without fetch */ }
  return {}
}

/** Draws a single sprite frame crisply onto `canvas`, grounded near the bottom-center. */
function drawFrame(canvas: HTMLCanvasElement, spec: SpriteSpec, frameIdx: number, img: HTMLImageElement, withShadow = true): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!img.complete || img.naturalWidth === 0) return
  ctx.imageSmoothingEnabled = false
  const f = frameIdx % Math.max(1, spec.frames)
  const sx = spec.vertical ? 0 : f * spec.frameWidth
  const sy = spec.vertical ? f * spec.frameHeight : spec.row * spec.frameHeight
  const pad = Math.round(canvas.width * 0.14)
  const scale = Math.max(1, Math.floor(Math.min((canvas.width - pad) / spec.frameWidth, (canvas.height - pad) / spec.frameHeight)))
  const dw = spec.frameWidth * scale
  const dh = spec.frameHeight * scale
  const dx = Math.floor((canvas.width - dw) / 2)
  const dy = Math.floor(canvas.height - dh - Math.max(4, Math.round(canvas.height * 0.1)))
  if (withShadow) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
    ctx.beginPath()
    ctx.ellipse(canvas.width / 2, dy + dh - 2, Math.min(dw * 0.38, canvas.width * 0.32), Math.max(3, scale * 1.4), 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.drawImage(img, sx, sy, spec.frameWidth, spec.frameHeight, dx, dy, dw, dh)
}

/**
 * Monster library & sprite reviewer accessible from the main menu: filter by habitat or boss,
 * inspect portrait, base stats, lore, and live Idle / Attack / Death animations across all 4 directions.
 */
export function showBestiary(root: HTMLElement, opts: BestiaryOptions): HTMLElement {
  let filter: BestiaryFilter = 'all'
  let selectedId = Object.keys(monsters)[0]
  let action: BestiaryAction = 'idle'
  let dir: Dir = 'down'
  let paused = false
  let frame = 0
  let elapsed = 0
  let manifest: Record<string, SheetInfo> = opts.manifest ?? cachedManifest ?? {}

  const count = h('span', { class: 'bestiary__count' })
  const filtersEl = h('div', { class: 'bestiary__filters', role: 'tablist', 'aria-label': 'Filter by habitat' })
  const rosterEl = h('div', { class: 'bestiary__roster' })
  const detailEl = h('div', { class: 'bestiary__detail' })

  // Main live animation canvas + 4-direction mini canvases
  const stageCanvas = h('canvas', { class: 'bestiary__canvas', width: '144', height: '144' }) as HTMLCanvasElement
  const frameReadout = h('span', { class: 'bestiary__meta' })
  const dirCanvases = new Map<Dir, HTMLCanvasElement>()

  /** Index in `SPRITE_VERSIONS[selectedId]`, or -1 for the sprite the game uses. */
  let version = -1
  const imageOf = () => SPRITE_VERSIONS[selectedId]?.[version]?.image ?? monsters[selectedId].image
  const poseSpec = (a: BestiaryAction, d: Dir) => spriteSpec(imageOf(), a, d, manifest, monsters[selectedId].image)
  const currentSpec = () => poseSpec(action, action === 'death' ? 'down' : dir)

  const paintStage = () => {
    const spec = currentSpec()
    if (!spec) {
      frameReadout.textContent = 'Loading sprite…'
      return
    }
    const img = loadImage(spec.url, paintStage)
    const f = frame % spec.frames
    drawFrame(stageCanvas, spec, f, img, true)
    const ms = spec.durations[f] ?? 100
    frameReadout.textContent = `${spec.frameWidth}×${spec.frameHeight} · F${f + 1}/${spec.frames} · ${ms}ms`

    // Also keep the 4-direction mini tiles painted for quick side-by-side pose review
    const poseAction: BestiaryAction = action === 'attack' ? 'attack' : 'idle'
    for (const d of DIRS) {
      const mini = dirCanvases.get(d.id)
      if (!mini) continue
      const msSpec = poseSpec(poseAction, d.id)
      if (!msSpec) continue
      const miniImg = loadImage(msSpec.url, paintStage)
      drawFrame(mini, msSpec, f % msSpec.frames, miniImg, false)
    }
  }

  const resetAnim = () => { frame = 0; elapsed = 0; paintStage() }

  const renderDetail = () => {
    const def = monsters[selectedId]
    const boss = isBossId(selectedId)
    const bossArea = boss ? selectedId.slice('boss_'.length) : ''

    const habitats = (def.habitats as readonly DungeonTheme[]).map((t) =>
      h('span', { class: `habitat-tag habitat-tag--${t}` }, HABITAT_LABELS[t] ?? t))

    const actionBtns = ACTIONS.map((a) => {
      const b = h('button', {
        class: `bestiary__pill${action === a.id ? ' is-active' : ''}`,
        type: 'button',
        'data-action': a.id,
      }, a.label) as HTMLButtonElement
      b.addEventListener('click', () => { action = a.id; renderDetail(); resetAnim() })
      return b
    })

    const dirBtns = DIRS.map((d) => {
      const b = h('button', {
        class: `bestiary__pill${dir === d.id && action !== 'death' ? ' is-active' : ''}`,
        type: 'button',
        'data-dir': d.id,
        disabled: action === 'death',
        title: d.label,
      }, `${d.arrow} ${d.label}`) as HTMLButtonElement
      b.addEventListener('click', () => { dir = d.id; renderDetail(); resetAnim() })
      return b
    })

    const versions = SPRITE_VERSIONS[selectedId] ?? []
    const versionBtns = [{ label: 'Current', at: -1 }, ...versions.map((v, at) => ({ label: `${v.label} (unused)`, at }))].map((v) => {
      const b = h('button', {
        class: `bestiary__pill${version === v.at ? ' is-active' : ''}`,
        type: 'button',
        'data-version': String(v.at),
      }, v.label) as HTMLButtonElement
      b.addEventListener('click', () => { version = v.at; renderDetail(); resetAnim() })
      return b
    })

    const pauseBtn = h('button', {
      class: `bestiary__pill${paused ? ' is-active' : ''}`,
      type: 'button',
      'data-control': 'pause',
    }, paused ? 'Play' : 'Pause') as HTMLButtonElement
    pauseBtn.addEventListener('click', () => { paused = !paused; renderDetail() })

    const stepBtn = h('button', {
      class: 'bestiary__pill',
      type: 'button',
      'data-control': 'step',
    }, 'Step +1') as HTMLButtonElement
    stepBtn.addEventListener('click', () => {
      paused = true
      frame += 1
      renderDetail()
      paintStage()
    })

    dirCanvases.clear()
    const strip = h('div', { class: 'bestiary__strip' }, ...DIRS.map((d) => {
      const c = h('canvas', { class: 'bestiary__mini-canvas', width: '56', height: '56' }) as HTMLCanvasElement
      dirCanvases.set(d.id, c)
      const tile = h('button', {
        class: `bestiary__mini${dir === d.id && action !== 'death' ? ' is-active' : ''}`,
        type: 'button',
        'aria-label': `Face ${d.label}`,
      }, c, h('span', {}, d.label)) as HTMLButtonElement
      tile.addEventListener('click', () => {
        if (action === 'death') action = 'idle'
        dir = d.id
        renderDetail()
        resetAnim()
      })
      return tile
    }))

    detailEl.replaceChildren(
      h('div', { class: 'bestiary__head' },
        h('div', { class: 'bestiary__portrait-frame' },
          h('img', { class: 'bestiary__portrait', src: `/assets/monsters/portraits/${imageOf()}.png`, alt: def.name }),
        ),
        h('div', { class: 'bestiary__identity' },
          h('div', { class: 'bestiary__name-row' },
            h('h2', { class: 'bestiary__name' }, def.name),
            boss && h('span', { class: 'bestiary__boss-badge' }, `Boss · Area ${bossArea}`),
          ),
          h('div', { class: 'bestiary__habitats' }, ...habitats),
          h('div', { class: 'bestiary__stats' },
            stat('hp', '/assets/ui/hud/heart-medallion.png', 'HP', String(def.health)),
            stat('atk', '/assets/ui/attack__icon.png', 'ATK', String(def.attack)),
            stat('gold', '/assets/ui/hud/gold-coins.png', 'GOLD', String(def.gold)),
          ),
        ),
      ),
      h('div', { class: 'bestiary__stage-wrap' },
        h('div', { class: 'bestiary__stage' },
          stageCanvas,
          frameReadout,
        ),
        h('div', { class: 'bestiary__controls' },
          h('div', { class: 'bestiary__ctrl-row' }, ...actionBtns),
          h('div', { class: 'bestiary__ctrl-row' }, ...dirBtns),
          h('div', { class: 'bestiary__ctrl-row' }, pauseBtn, stepBtn),
          versions.length > 0 && h('div', { class: 'bestiary__ctrl-row' }, ...versionBtns),
        ),
      ),
      strip,
      h('p', { class: 'bestiary__lore' }, def.lore),
    )
    paintStage()
  }

  const renderRoster = () => {
    const list = filterMonsters(filter)
    count.textContent = `${list.length} ${list.length === 1 ? 'creature' : 'creatures'}`
    if (!list.some(([id]) => id === selectedId) && list.length) { selectedId = list[0][0]; version = -1 }

    filtersEl.replaceChildren(...FILTERS.map((f) => {
      const b = h('button', {
        class: `bestiary__filter${filter === f.id ? ' is-active' : ''}`,
        type: 'button',
        role: 'tab',
        'aria-selected': String(filter === f.id),
        'data-filter': f.id,
      }, f.label) as HTMLButtonElement
      b.addEventListener('click', () => { filter = f.id; renderRoster(); renderDetail(); resetAnim() })
      return b
    }))

    rosterEl.replaceChildren(...list.map(([id, def]) => {
      const boss = isBossId(id)
      const card = h('button', {
        class: `bestiary__card${id === selectedId ? ' is-selected' : ''}${boss ? ' is-boss' : ''}`,
        type: 'button',
        'data-monster': id,
      },
        h('img', { class: 'bestiary__card-img', src: `/assets/monsters/portraits/${def.image}.png`, alt: '' }),
        h('span', { class: 'bestiary__card-name' }, def.name),
      ) as HTMLButtonElement
      card.addEventListener('click', () => {
        selectedId = id
        version = -1
        for (const c of rosterEl.children) c.classList.toggle('is-selected', (c as HTMLElement).dataset.monster === id)
        renderDetail()
        resetAnim()
      })
      return card
    }))
  }

  const screen = mountScreen(root, h('div', { class: 'bestiary' },
    h('div', { class: 'bestiary__top' },
      h('h1', { class: 'class-select__title' }, 'Bestiary'),
      count,
    ),
    filtersEl,
    h('div', { class: 'bestiary__layout' },
      rosterEl,
      detailEl,
    ),
    h('div', { class: 'bestiary__footer' },
      gothicButton('Back', () => { stop(); opts.onBack() }),
    ),
  ))

  // Animation loop; stops automatically once the screen leaves the DOM.
  let rafId = 0
  let lastTs = 0
  let alive = true
  const stop = () => { alive = false; cancelAnimationFrame(rafId) }
  const tick = (ts: number) => {
    if (!alive || !screen.isConnected) { stop(); return }
    const dt = lastTs ? Math.min(200, ts - lastTs) : 0
    lastTs = ts
    if (!paused) {
      const spec = currentSpec()
      if (spec && spec.frames > 1) {
        elapsed += dt
        const dur = spec.durations[frame % spec.frames] || 100
        if (elapsed >= dur) {
          elapsed -= dur
          frame = (frame + 1) % spec.frames
          paintStage()
        }
      }
    }
    rafId = requestAnimationFrame(tick)
  }

  renderRoster()
  renderDetail()
  if (!opts.manifest && !cachedManifest) {
    void fetchManifest().then((m) => {
      if (!alive || !Object.keys(m).length) return
      manifest = m
      paintStage()
    })
  }
  rafId = requestAnimationFrame(tick)
  return screen
}
