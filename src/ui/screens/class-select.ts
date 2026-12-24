import { heroes, skills } from '../../data'
import { canPreviewSkill, type PreviewSlotKind } from '../../game/preview/sandbox'
import { mountClassPreview, type ClassPreviewOptions, type PreviewLayout } from '../../game/preview/controller'
import { h } from '../dom'
import { skillArt } from '../skills-bar'
import { introButton, mountScreen } from './main-menu'

export interface ClassSelectOptions {
  onStart(classId: string): void
  onBack(): void
  /** Injectable renderer factory for unit tests; defaults to the real Phaser preview engine. */
  createPreviewRenderer?: ClassPreviewOptions['createRenderer']
}

export const CLASSES = ['paladin', 'wizard', 'priest', 'archer'] as const
export type ClassId = (typeof CLASSES)[number]

const CLASS_ASSETS = '/assets/ui/class-select/'
export const CLASS_SELECT_BG = `${CLASS_ASSETS}bg-desktop.png`
export const HERO_ILLUSTRATIONS: Record<ClassId, string> = {
  paladin: `${CLASS_ASSETS}heroes/paladin.png`,
  wizard: `${CLASS_ASSETS}heroes/wizard.png`,
  priest: `${CLASS_ASSETS}heroes/priest.png`,
  archer: `${CLASS_ASSETS}heroes/archer.png`,
}

const DUAL_ARENA_QUERY = '(min-width: 1120px)'

const stat = (cls: string, src: string, label: string, value: string) =>
  h('span', { class: `class-select__stat class-select__stat--${cls}` }, h('img', { src, alt: '' }), `${label} ${value}`)

/** Gothic HUD styled button (stat-panel 9-slice) for this screen's actions. */
const gothicButton = (label: string, fn: () => void, primary = false) => {
  const b = introButton(label, fn)
  b.classList.add('gothic-btn')
  if (primary) b.classList.add('gothic-btn--primary')
  return b
}

function queryDualLayout(): { mql: MediaQueryList | null; dual: boolean } {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return { mql: null, dual: true }
  }
  const mql = window.matchMedia(DUAL_ARENA_QUERY)
  return { mql, dual: mql.matches }
}

/**
 * Desktop-first class selection screen: painted ruins backdrop, full-body hero illustration,
 * 4 real-sprite class cards, stats/skills/passive details and an isolated live Phaser combat preview.
 */
export function showClassSelect(root: HTMLElement, opts: ClassSelectOptions): HTMLElement {
  let selected: ClassId | null = null
  let selectedSkillId: string | null = null
  let activeMode: PreviewSlotKind = 'attack'
  let cleanedUp = false

  const { mql, dual } = queryDualLayout()
  let layout: PreviewLayout = dual ? 'dual' : 'single'

  const bg = h('img', {
    class: 'hero-select__bg',
    src: CLASS_SELECT_BG,
    alt: '',
    'aria-hidden': 'true',
  }) as HTMLImageElement

  const artImg = h('img', {
    class: 'hero-select__art',
    alt: '',
    'aria-hidden': 'true',
    hidden: true,
  }) as HTMLImageElement
  const stageEl = h('div', { class: 'hero-select__stage is-empty' }, artImg)

  const detailsEl = h('div', { class: 'hero-select__details' })
  const canvasHost = h('div', {
    class: 'hero-select__canvas-host',
    'data-layout': layout,
    'data-mode': activeMode,
  })
  const demoStatus = h('p', { class: 'hero-select__demo-status', 'aria-live': 'polite' })

  const attackBtn = h('button', {
    class: 'hero-select__demo-btn',
    type: 'button',
    'data-preview-action': 'attack',
  }, 'Attack') as HTMLButtonElement
  const skillBtn = h('button', {
    class: 'hero-select__demo-btn',
    type: 'button',
    'data-preview-action': 'skill',
  }, 'Skill') as HTMLButtonElement

  const previewEl = h('div', { class: 'hero-select__preview' },
    canvasHost,
    h('div', { class: 'hero-select__demo-bar' }, attackBtn, skillBtn),
    demoStatus,
  )

  const infoPanel = h('div', { class: 'class-select__info hero-select__panel is-empty' },
    detailsEl,
    h('div', { class: 'hero-select__divider', 'aria-hidden': 'true' }),
    previewEl,
  )

  let preview: ReturnType<typeof mountClassPreview> | null = null
  let observer: MutationObserver | null = null

  const cleanup = () => {
    if (cleanedUp) return
    cleanedUp = true
    mql?.removeEventListener('change', onMediaChange)
    observer?.disconnect()
    observer = null
    preview?.destroy()
    preview = null
  }

  const backBtn = gothicButton('Back', () => { cleanup(); opts.onBack() })
  backBtn.classList.add('hero-select__back')

  const startBtn = gothicButton('Start Game', () => {
    if (!selected) return
    const picked = selected
    cleanup()
    opts.onStart(picked)
  }, true)
  startBtn.classList.add('hero-select__start')

  const cards = CLASSES.map((id) => {
    const card = h('button', {
      class: 'class-card hero-select__card',
      type: 'button',
      role: 'radio',
      'aria-checked': 'false',
      'data-class': id,
      'aria-label': heroes[id].name,
    },
      h('img', { src: `/assets/heroes/${id}.gif`, alt: '' }),
      h('span', { class: 'class-card__name', 'aria-hidden': 'true' }, heroes[id].name),
    ) as HTMLButtonElement
    card.addEventListener('click', () => pick(id))
    return card
  })

  const gridEl = h('div', {
    class: 'class-select__grid hero-select__cards',
    role: 'radiogroup',
    'aria-label': 'Choose your class',
  }, ...cards)

  gridEl.addEventListener('keydown', (e: KeyboardEvent) => {
    const idx = cards.indexOf(document.activeElement as HTMLButtonElement)
    if (idx < 0) return
    let next = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % cards.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + cards.length) % cards.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = cards.length - 1
    if (next < 0) return
    e.preventDefault()
    cards[next].focus()
    pick(CLASSES[next])
  })

  let lastActiveKind: PreviewSlotKind = 'attack'

  const syncPreviewControls = (updatedKind?: PreviewSlotKind) => {
    if (updatedKind && preview?.slots[updatedKind].isBusy()) lastActiveKind = updatedKind
    canvasHost.dataset.layout = layout
    canvasHost.dataset.mode = activeMode
    const hasHero = selected !== null
    const atkBusy = preview?.slots.attack.isBusy() ?? false
    const sklBusy = preview?.slots.skill.isBusy() ?? false
    const skillCap = selected && selectedSkillId ? canPreviewSkill(selected, selectedSkillId) : { supported: false as const, reason: '' }
    const skillDef = selectedSkillId ? skills[selectedSkillId] : undefined

    attackBtn.disabled = !hasHero || atkBusy
    attackBtn.classList.toggle('is-active', layout === 'single' && activeMode === 'attack')
    attackBtn.classList.toggle('is-busy', atkBusy)
    attackBtn.setAttribute('aria-busy', String(atkBusy))
    attackBtn.setAttribute('aria-label', hasHero ? `Preview ${heroes[selected!].name} Basic Attack` : 'Preview Attack')

    skillBtn.disabled = !hasHero || !skillCap.supported || sklBusy
    skillBtn.classList.toggle('is-active', layout === 'single' && activeMode === 'skill')
    skillBtn.classList.toggle('is-busy', sklBusy)
    skillBtn.setAttribute('aria-busy', String(sklBusy))
    skillBtn.setAttribute('aria-label', skillDef ? `Preview skill: ${skillDef.name}` : 'Preview Skill')

    if (!hasHero) {
      demoStatus.textContent = 'Select a hero to preview combat'
      return
    }
    if (!skillCap.supported && (layout === 'single' ? activeMode === 'skill' : true)) {
      demoStatus.textContent = skillCap.reason
      return
    }
    const atkOut = preview?.slots.attack.getOutcome() ?? ''
    const sklOut = preview?.slots.skill.getOutcome() ?? ''
    if (layout === 'single') {
      const activeOut = activeMode === 'attack' ? atkOut : sklOut
      demoStatus.textContent = activeOut || `Idle · Click ${activeMode === 'attack' ? 'Attack' : (skillDef?.name ?? 'Skill')} to preview`
    } else {
      const latest = lastActiveKind === 'skill' ? (sklOut || atkOut) : (atkOut || sklOut)
      demoStatus.textContent = latest || 'Idle · Click Attack or Skill to preview'
    }
  }

  const triggerPreview = (kind: PreviewSlotKind) => {
    if (!selected || !preview) return
    activeMode = kind
    preview.setLayout(layout, activeMode)
    preview.trigger(kind)
    syncPreviewControls()
  }

  attackBtn.addEventListener('click', () => triggerPreview('attack'))
  skillBtn.addEventListener('click', () => triggerPreview('skill'))

  let skillDescEl: HTMLElement | null = null
  let currentSkillBtns: HTMLButtonElement[] = []

  const syncSkillDesc = () => {
    if (!selected || !skillDescEl) return
    const hero = heroes[selected]
    const activeSkillId = selectedSkillId ?? hero.skills[0]
    const activeSkill = skills[activeSkillId]
    const skillCap = canPreviewSkill(selected, activeSkillId)
    for (const b of currentSkillBtns) {
      const on = b.dataset.skill === activeSkillId
      b.classList.toggle('is-selected', on)
      b.setAttribute('aria-pressed', String(on))
    }
    if (!activeSkill) {
      skillDescEl.replaceChildren()
      return
    }
    skillDescEl.replaceChildren(
      h('span', { class: 'hero-select__skill-name' }, activeSkill.name),
      ` (${activeSkill.type}) — ${activeSkill.description}`,
      ...(skillCap.supported ? [] : [h('span', { class: 'hero-select__skill-note' }, ` · ${skillCap.reason}`)]),
    )
  }

  const selectSkill = (skillId: string, runNow: boolean) => {
    if (!selected) return
    selectedSkillId = skillId
    activeMode = 'skill'
    preview?.setLayout(layout, activeMode)
    preview?.setSkill(skillId)
    syncSkillDesc()
    if (runNow) preview?.trigger('skill')
    syncPreviewControls()
  }

  const renderDetails = () => {
    currentSkillBtns = []
    skillDescEl = null
    if (!selected) {
      infoPanel.classList.add('is-empty')
      detailsEl.replaceChildren(
        h('h2', {}, 'Select your hero'),
        h('p', { class: 'class-select__hint' }, 'Choose a class to inspect its stats, skills and live combat preview'),
      )
      return
    }
    infoPanel.classList.remove('is-empty')
    const hero = heroes[selected]
    const { health, attack, critical } = hero.initialStats
    const passive = hero.passiveSkills[0]
    const activeSkillId = selectedSkillId ?? hero.skills[0]

    currentSkillBtns = hero.skills.map((id) => {
      const art = skillArt(id)
      const def = skills[id]
      const isActive = id === activeSkillId
      const b = h('button', {
        class: `class-select__skill hero-select__skill-btn${isActive ? ' is-selected' : ''}${art.glow ? ' is-glow' : ''}`,
        type: 'button',
        'data-skill': id,
        'aria-pressed': String(isActive),
        'aria-label': def ? `${def.name}: ${def.description}` : id,
        title: def?.name ?? id,
      },
        h('img', { class: art.kit ? 'is-kit' : '', src: `/${art.src}`, alt: '' }),
      ) as HTMLButtonElement
      b.addEventListener('click', () => selectSkill(id, true))
      return b
    })

    skillDescEl = h('p', { class: 'hero-select__skill-desc' })
    syncSkillDesc()

    detailsEl.replaceChildren(
      h('h2', {}, hero.name),
      h('div', { class: 'class-select__stats' },
        stat('hp', '/assets/ui/hud/heart-medallion.png', 'HP', String(health)),
        stat('atk', '/assets/ui/attack__icon.png', 'ATK', String(attack)),
        stat('crit', '/assets/ui/critical__icon.png', 'CRIT', `${Math.round(critical * 100)}%`),
      ),
      h('div', { class: 'class-select__skills', role: 'group', 'aria-label': `${hero.name} active skills` }, ...currentSkillBtns),
      skillDescEl,
      h('p', { class: 'class-select__passive' },
        h('span', { class: 'class-select__passive-name' }, passive.name),
        ` — ${passive.description}`,
      ),
    )
  }

  const render = () => {
    cards.forEach((c, idx) => {
      const isSelected = c.dataset.class === selected
      c.classList.toggle('is-selected', isSelected)
      c.setAttribute('aria-checked', String(isSelected))
      c.tabIndex = isSelected || (!selected && idx === 0) ? 0 : -1
    })
    startBtn.disabled = !selected
    stageEl.classList.toggle('is-empty', !selected)
    if (selected) {
      const nextSrc = HERO_ILLUSTRATIONS[selected]
      if (artImg.getAttribute('src') !== nextSrc) {
        artImg.setAttribute('src', nextSrc)
        artImg.classList.remove('is-entering')
        void artImg.offsetWidth
        artImg.classList.add('is-entering')
      }
      artImg.hidden = false
    } else {
      artImg.hidden = true
      artImg.removeAttribute('src')
    }
    renderDetails()
    syncPreviewControls()
  }

  const pick = (id: ClassId) => {
    if (selected === id) return
    selected = id
    selectedSkillId = heroes[id].skills[0] ?? null
    preview?.setClass(id, selectedSkillId ?? undefined)
    render()
  }

  const onMediaChange = (e: MediaQueryListEvent) => {
    layout = e.matches ? 'dual' : 'single'
    preview?.setLayout(layout, activeMode)
    syncPreviewControls()
  }
  mql?.addEventListener('change', onMediaChange)

  const screen = mountScreen(root, h('div', { class: 'class-select hero-select' },
    bg,
    h('div', { class: 'hero-select__shell' },
      backBtn,
      h('h1', { class: 'class-select__title hero-select__title' }, 'Choose your class'),
      stageEl,
      gridEl,
      infoPanel,
      h('div', { class: 'screen__actions hero-select__actions' }, startBtn),
    ),
  ))

  preview = mountClassPreview(canvasHost, {
    layout,
    activeMode,
    onUpdate: syncPreviewControls,
    createRenderer: opts.createPreviewRenderer,
  })
  render()

  // Guarantee complete teardown even if the screen is unmounted externally via root.replaceChildren() or root.remove().
  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(() => {
      if (!screen.isConnected) cleanup()
    })
    observer.observe(root, { childList: true })
    if (root.parentNode) observer.observe(root.parentNode, { childList: true })
  }

  return screen
}
