import { describe, expect, it } from 'vitest'
import { AnimGate } from '../../src/game/render/anim-gate'

const setup = () => {
  const calls: boolean[] = []
  return { calls, gate: new AnimGate((b) => calls.push(b)) }
}

describe('AnimGate', () => {
  it('is busy from the first acquire until the last release', () => {
    const { calls, gate } = setup()
    const a = gate.acquire()
    const b = gate.acquire()
    expect(calls).toEqual([true])
    a()
    expect(calls).toEqual([true])
    b()
    expect(calls).toEqual([true, false])
  })

  it('ignores a release called twice', () => {
    const { calls, gate } = setup()
    const a = gate.acquire()
    const b = gate.acquire()
    a(); a()
    expect(calls).toEqual([true])
    b()
    expect(calls).toEqual([true, false])
  })

  it('hold releases when the promise resolves or rejects', async () => {
    const { calls, gate } = setup()
    await gate.hold(Promise.resolve())
    await gate.hold(Promise.reject(new Error('x')))
    expect(calls).toEqual([true, false, true, false])
  })

  it('reset releases everything and makes older releases no-ops', () => {
    const { calls, gate } = setup()
    const old = gate.acquire()
    gate.reset()
    expect(calls).toEqual([true, false])
    const fresh = gate.acquire()
    old()
    expect(calls).toEqual([true, false, true])
    fresh()
    expect(calls).toEqual([true, false, true, false])
  })

  it('reset when idle does not signal', () => {
    const { calls, gate } = setup()
    gate.reset()
    expect(calls).toEqual([])
  })

  it('allows re-entrant acquire from inside the release signal', () => {
    const calls: boolean[] = []
    let inner: (() => void) | undefined
    const gate: AnimGate = new AnimGate((b) => {
      calls.push(b)
      if (!b && !inner) inner = gate.acquire() // e.g. a queued move starting a new tween
    })
    gate.acquire()()
    expect(calls).toEqual([true, false, true])
    inner!()
    expect(calls).toEqual([true, false, true, false])
  })
})
