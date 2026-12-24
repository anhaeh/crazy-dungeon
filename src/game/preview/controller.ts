import { createPreviewSlot, type PreviewSlot, type PreviewSlotKind } from './sandbox'

export type PreviewLayout = 'dual' | 'single'

export interface PreviewSlots {
  attack: PreviewSlot
  skill: PreviewSlot
}

export interface PreviewRenderer {
  setLayout(layout: PreviewLayout, activeMode: PreviewSlotKind): void
  rebuild(kind: PreviewSlotKind): void
  destroy(): void
}

export interface ClassPreviewOptions {
  layout: PreviewLayout
  activeMode: PreviewSlotKind
  onUpdate?: (kind?: PreviewSlotKind) => void
  /** Injectable renderer hook for unit tests; defaults to the real Phaser engine in browsers. */
  createRenderer?: (host: HTMLElement, slots: PreviewSlots, layout: PreviewLayout, activeMode: PreviewSlotKind) => PreviewRenderer
}

export interface ClassPreviewHandle {
  readonly slots: PreviewSlots
  setClass(classId: string | null, skillId?: string): void
  setSkill(skillId: string): void
  setLayout(layout: PreviewLayout, activeMode: PreviewSlotKind): void
  trigger(kind: PreviewSlotKind): boolean
  cancel(): void
  destroy(): void
}

/** Phaser requires a real Canvas 2D context even at import time; skip loading it in headless DOM tests. */
function canMountPhaser(): boolean {
  if (typeof document === 'undefined') return false
  try {
    return document.createElement('canvas').getContext('2d') !== null
  } catch {
    return false
  }
}

/**
 * Mounts the isolated combat preview into `host`, returning a clean controller handle
 * for changing class/skill, switching dual/single viewport layout, triggering actions and tearing down.
 */
export function mountClassPreview(host: HTMLElement, opts: ClassPreviewOptions): ClassPreviewHandle {
  let destroyed = false
  let layout = opts.layout
  let activeMode = opts.activeMode
  let renderer: PreviewRenderer | null = null

  const slots: PreviewSlots = {
    attack: createPreviewSlot('attack', {
      onReset: () => renderer?.rebuild('attack'),
      onChange: () => opts.onUpdate?.('attack'),
    }, 101),
    skill: createPreviewSlot('skill', {
      onReset: () => renderer?.rebuild('skill'),
      onChange: () => opts.onUpdate?.('skill'),
    }, 211),
  }

  if (opts.createRenderer) {
    renderer = opts.createRenderer(host, slots, layout, activeMode)
  } else if (canMountPhaser()) {
    void import('./stage').then(({ createPhaserRenderer }) => {
      if (destroyed || !host.isConnected) return
      renderer = createPhaserRenderer(host, slots, layout, activeMode)
    }).catch(() => {
      // Keep the pure sandbox responsive even if renderer initialization fails.
    })
  }

  return {
    slots,
    setClass(classId, skillId) {
      if (destroyed) return
      slots.attack.configure(classId)
      slots.skill.configure(classId, skillId)
    },
    setSkill(skillId) {
      if (destroyed) return
      const current = slots.skill.getClassId()
      slots.skill.configure(current, skillId)
    },
    setLayout(nextLayout, nextMode) {
      if (destroyed) return
      layout = nextLayout
      activeMode = nextMode
      renderer?.setLayout(layout, activeMode)
    },
    trigger(kind) {
      if (destroyed) return false
      return slots[kind].trigger()
    },
    cancel() {
      slots.attack.cancel()
      slots.skill.cancel()
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      slots.attack.dispose()
      slots.skill.dispose()
      renderer?.destroy()
      renderer = null
    },
  }
}
