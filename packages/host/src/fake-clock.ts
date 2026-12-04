interface Timer {
  at: number
  fn: () => void
  /** The period of an interval, or null for a timeout. */
  every: number | null
}

/**
 * A clock with the timer methods of the browser, for tests: `tick` moves the time and runs each
 * timer that is due, in order. No real time passes.
 */
export class FakeClock {
  #now: number
  #next = 1
  readonly #timers = new Map<number, Timer>()

  constructor(start = 0) {
    this.#now = start
  }

  now = (): number => this.#now

  setInterval = (fn: () => void, ms: number): number =>
    this.#add({ at: this.#now + ms, fn, every: ms })

  setTimeout = (fn: () => void, ms: number): number =>
    this.#add({ at: this.#now + ms, fn, every: null })

  clearInterval = (id: number): void => void this.#timers.delete(id)

  clearTimeout = (id: number): void => void this.#timers.delete(id)

  /** The number of timers that wait. */
  pending(): number {
    return this.#timers.size
  }

  /** Moves the time by `ms`, and runs each timer that is due. */
  tick(ms: number): void {
    const end = this.#now + ms
    for (;;) {
      const due = [...this.#timers.entries()]
        .filter(([, timer]) => timer.at <= end)
        .sort((a, b) => a[1].at - b[1].at)[0]
      if (due === undefined) break
      const [id, timer] = due
      this.#now = timer.at
      if (timer.every === null) this.#timers.delete(id)
      else timer.at += timer.every
      timer.fn()
    }
    this.#now = end
  }

  #add(timer: Timer): number {
    const id = this.#next++
    this.#timers.set(id, timer)
    return id
  }
}
