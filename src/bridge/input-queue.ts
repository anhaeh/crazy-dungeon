/**
 * Runs actions immediately when free; while busy (or while another action is still
 * running/emitting) keeps only the latest one (max 1 pending). Never runs nested:
 * the pending action is drained after the running one has fully finished.
 */
export class InputQueue<A> {
  private busy = false
  private running = false
  private pending: { a: A } | null = null

  constructor(private run: (a: A) => void) {}

  push(a: A): void {
    if (this.busy || this.running) this.pending = { a }
    else this.exec(a)
  }

  /** May be called re-entrantly from inside `run` (busy is read on the next push). */
  setBusy(b: boolean): void {
    this.busy = b
    this.drain()
  }

  clear(): void {
    this.pending = null
  }

  private drain(): void {
    while (!this.busy && !this.running && this.pending) {
      const { a } = this.pending
      this.pending = null
      this.exec(a)
    }
  }

  private exec(a: A): void {
    this.running = true
    try {
      this.run(a)
    } finally {
      this.running = false
    }
    this.drain()
  }
}
