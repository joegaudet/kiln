/** The timer methods of the browser that the refresher uses. A test gives a fake clock. */
export interface Clock {
  now(): number
  setInterval(fn: () => void, ms: number): number
  clearInterval(id: number): void
}

export interface RefresherOptions {
  clock: Clock
  isVisible: () => boolean
  refresh: () => void
  /** False stops the refresh of the timer and of the focus, for example with few points (NFR-6). */
  canRefresh?: () => boolean
  /** 60 seconds (FR-5). */
  intervalMs?: number
}

export interface Refresher {
  start(): void
  stop(): void
  /** Call on `visibilitychange`. */
  visibilityChanged(): void
  /** Call on the `focus` event of the window. */
  focused(): void
  /** The Refresh button. */
  refreshNow(): void
}

/**
 * The refresh rule of the list (FR-5): when the window gets the focus, each 60 seconds while it
 * is visible, and with Refresh. A hidden window sends no request (NFR-6).
 */
export function createRefresher(options: RefresherOptions): Refresher {
  const intervalMs = options.intervalMs ?? 60_000
  let running = false
  let timer: number | null = null

  const clear = () => {
    if (timer !== null) options.clock.clearInterval(timer)
    timer = null
  }
  const canRefresh = options.canRefresh ?? (() => true)
  const tick = () => {
    if (canRefresh()) options.refresh()
  }
  const schedule = () => {
    clear()
    if (running && options.isVisible()) timer = options.clock.setInterval(tick, intervalMs)
  }
  const refreshAndSchedule = (byHand: boolean) => {
    if (!running) return
    if (byHand) options.refresh()
    else tick()
    schedule()
  }

  return {
    start() {
      running = true
      schedule()
    },
    stop() {
      running = false
      clear()
    },
    visibilityChanged() {
      if (!running) return
      if (options.isVisible()) refreshAndSchedule(false)
      else clear()
    },
    focused: () => refreshAndSchedule(false),
    /** Refresh by hand: it runs with few points too. */
    refreshNow: () => refreshAndSchedule(true),
  }
}
