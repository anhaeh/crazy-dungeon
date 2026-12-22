/** Effects in flight. `cancelAll` stops them and settles their promises, so nothing waits on an effect that is gone. */
export class Pending {
  private cancels = new Set<() => void>()

  /** `start` begins the effect, calls `done` when it ends, and returns how to stop it early. */
  run(start: (done: () => void) => () => void): Promise<void> {
    return new Promise((resolve) => {
      let finished = false
      let cancel: (() => void) | undefined
      const done = () => {
        finished = true
        if (cancel) this.cancels.delete(cancel)
        resolve()
      }
      const stop = start(done)
      if (finished) return
      cancel = () => { stop(); done() }
      this.cancels.add(cancel)
    })
  }

  cancelAll(): void {
    for (const cancel of [...this.cancels]) cancel()
  }
}
