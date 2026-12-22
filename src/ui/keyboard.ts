import type { Action, Controller } from '../bridge/controller'
import { inputBlocked } from './dom'

/** Slot labels for Digit/Numpad 1–6, the only skill bindings in `actionFor`. */
export const SKILL_HOTKEYS = ['1', '2', '3', '4', '5', '6'] as const

const KEYS: Record<string, Action> = {
  ArrowUp: { kind: 'move', dir: 'up' }, KeyW: { kind: 'move', dir: 'up' },
  ArrowDown: { kind: 'move', dir: 'down' }, KeyS: { kind: 'move', dir: 'down' },
  ArrowLeft: { kind: 'move', dir: 'left' }, KeyA: { kind: 'move', dir: 'left' },
  ArrowRight: { kind: 'move', dir: 'right' }, KeyD: { kind: 'move', dir: 'right' },
  Space: { kind: 'confirm' },
}

function actionFor(code: string, ctrl: Controller): Action | null {
  const digit = /^(?:Digit|Numpad)([1-6])$/.exec(code)
  if (digit) {
    const slot = ctrl.getState().player.skills[Number(digit[1]) - 1]
    return slot ? { kind: 'skill', id: slot.id } : null
  }
  return KEYS[code] ?? null
}

/** Desktop controls. Holding a key does not repeat. Returns the unbind function. */
export function bindKeyboard(ctrl: Controller): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    const a = actionFor(e.code, ctrl)
    if (!a || inputBlocked()) return // an open panel keeps its keys
    e.preventDefault()
    ctrl.dispatch(a)
  }
  window.addEventListener('keydown', onKey)
  return () => window.removeEventListener('keydown', onKey)
}
