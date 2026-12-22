/**
 * Counts the blocking animations in flight: signals `busy(true)` when the first starts
 * and `busy(false)` when the last ends. Phaser-free so it can be unit-tested.
 */
export class AnimGate {
  private count = 0
  private generation = 0

  constructor(private busy: (b: boolean) => void) {}

  /** Marks one blocking animation as running. The returned release is idempotent. */
  acquire(): () => void {
    const gen = this.generation
    let released = false
    if (this.count++ === 0) this.busy(true)
    return () => {
      if (released || gen !== this.generation) return
      released = true
      if (--this.count === 0) this.busy(false)
    }
  }

  /** Keeps the gate busy until `p` settles, whether it resolves or rejects. */
  hold(p: Promise<unknown>): Promise<void> {
    const release = this.acquire()
    return p.then(release, release)
  }

  /** Forgets every running animation (rebuild/shutdown); releases taken before are ignored. */
  reset(): void {
    this.generation++
    const wasBusy = this.count > 0
    this.count = 0
    if (wasBusy) this.busy(false)
  }
}
