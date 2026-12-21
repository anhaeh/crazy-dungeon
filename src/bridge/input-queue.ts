/** Runs actions immediately when free; while busy keeps only the latest one (max 1 pending). */
export class InputQueue<A> {
  private busy = false
  private pending: { a: A } | null = null

  constructor(private run: (a: A) => void) {}

  push(a: A): void {
    if (this.busy) this.pending = { a }
    else this.run(a)
  }

  /** May be called re-entrantly from inside `run` (busy is read on the next push). */
  setBusy(b: boolean): void {
    this.busy = b
    if (b || !this.pending) return
    const { a } = this.pending
    this.pending = null
    this.run(a)
  }

  clear(): void {
    this.pending = null
  }
}
