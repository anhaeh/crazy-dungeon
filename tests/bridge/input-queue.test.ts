import { describe, expect, it } from 'vitest'
import { InputQueue } from '../../src/bridge/input-queue'

describe('InputQueue', () => {
  it('runs immediately when free', () => {
    const ran: number[] = []
    new InputQueue<number>((a) => ran.push(a)).push(1)
    expect(ran).toEqual([1])
  })
  it('busy + 3 pushes -> only the last runs on release', () => {
    const ran: number[] = []
    const q = new InputQueue<number>((a) => ran.push(a))
    q.setBusy(true)
    q.push(1); q.push(2); q.push(3)
    expect(ran).toEqual([])
    q.setBusy(false)
    expect(ran).toEqual([3])
    q.setBusy(false)
    expect(ran).toEqual([3])
  })
  it('clear drops the pending action', () => {
    const ran: number[] = []
    const q = new InputQueue<number>((a) => ran.push(a))
    q.setBusy(true); q.push(1); q.clear(); q.setBusy(false)
    expect(ran).toEqual([])
  })
  it('setBusy(true) during run queues the next push', () => {
    const ran: number[] = []
    const q: InputQueue<number> = new InputQueue<number>((a) => { ran.push(a); if (a === 1) q.setBusy(true) })
    q.push(1); q.push(2)
    expect(ran).toEqual([1])
    q.setBusy(false)
    expect(ran).toEqual([1, 2])
  })
})

describe('InputQueue re-entrancy', () => {
  it('push and setBusy(false) during run are deferred until run finishes', () => {
    const log: string[] = []
    const q: InputQueue<number> = new InputQueue<number>((a) => {
      log.push(`start${a}`)
      if (a === 1) { q.push(2); q.setBusy(false) }
      log.push(`end${a}`)
    })
    q.push(1)
    expect(log).toEqual(['start1', 'end1', 'start2', 'end2'])
  })
})
