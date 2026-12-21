// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chosenView, chooseView, viewMode } from '../../src/game/view-mode'

beforeEach(() => { localStorage.clear(); history.replaceState(null, '', '/') })
afterEach(() => vi.restoreAllMocks())

describe('viewMode', () => {
  it('draws the chosen view when WebGL is available', () => {
    expect(viewMode('3d', true)).toBe('3d')
    expect(viewMode('2d', true)).toBe('2d')
  })
  it('falls back to 2D without WebGL', () => expect(viewMode('3d', false)).toBe('2d'))
})

describe('chosenView', () => {
  it('is 3D until the player chooses', () => expect(chosenView()).toBe('3d'))
  it('remembers the choice', () => {
    chooseView('2d')
    expect(chosenView()).toBe('2d')
    chooseView('3d')
    expect(chosenView()).toBe('3d')
  })
  it('is 2D when the page was opened with ?2d', () => {
    history.replaceState(null, '', '/?2d')
    expect(chosenView()).toBe('2d')
  })
  it('lets the player leave a ?2d link, keeping the rest of the URL', () => {
    history.replaceState(null, '', '/?2d&x=1')
    chooseView('3d')
    expect(chosenView()).toBe('3d')
    expect(location.search).toBe('?x=1')
  })
  it('still switches for this visit when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    chooseView('2d')
    expect(chosenView()).toBe('2d')
    chooseView('3d')
    expect(chosenView()).toBe('3d')
  })
})
