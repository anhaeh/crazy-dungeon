// @vitest-environment happy-dom
import { existsSync } from 'node:fs'
import { afterEach, expect, it } from 'vitest'
import { createBus } from '../../src/bridge/bus'
import type { Controller } from '../../src/bridge/controller'
import { createQuestLog } from '../../src/bridge/quest-log'
import { openMenu } from '../../src/ui/panels/menu'
import { LOG_ICONS } from '../../src/ui/panels/quest-log'
import { closeSheet } from '../../src/ui/panels/sheet'
import { setup } from '../core/helpers'

const root = document.createElement('div')
document.body.append(root)
afterEach(() => closeSheet())

it('opens from the menu, newest first, one icon per entry', () => {
  const s = setup()
  const bus = createBus()
  const ctrl: Controller = { dispatch: () => {}, setAnimating: () => {}, clearPending: () => {}, getState: () => s }
  const log = createQuestLog(s, bus)
  bus.emit({ type: 'damageDealt', monsterId: 'm1', amount: 14, critical: false })
  openMenu({ root, ctrl, bus }, { onRetreat: () => {}, log })
  const btn = [...root.querySelectorAll<HTMLButtonElement>('.menu button')].find((b) => b.textContent === 'Quest log')!
  btn.click()
  const texts = [...root.querySelectorAll('.quest-log__entry')].map((e) => e.textContent)
  expect(texts).toEqual(['You hit Goblin: 14', 'Begin dungeon 1'])
  expect(root.querySelector('.quest-log__entry--attack img')!.getAttribute('src')).toBe('assets/items/Item__00.png')
  expect(root.querySelector('.sheet--log .sheet__title')!.textContent).toBe('Quest log · Dungeon 1')
})

it('gives every kind its own existing icon', () => {
  const files = Object.values(LOG_ICONS)
  expect(new Set(files).size).toBe(files.length)
  for (const f of files) expect(existsSync(`public/${f}`), f).toBe(true)
})
