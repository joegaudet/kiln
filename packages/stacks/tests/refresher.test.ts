import { describe, expect, it } from 'vitest'
import { createRefresher, type Clock } from '@kiln/stacks'

/** A clock with the timer methods of the browser, moved by hand. No real time passes. */
function fakeClock() {
  let now = 0
  let next = 1
  const timers = new Map<number, { at: number; fn: () => void; every: number | null }>()
  const clock: Clock & { tick(ms: number): void } = {
    now: () => now,
    setInterval: (fn, ms) => {
      timers.set(next, { at: now + ms, fn, every: ms })
      return next++
    },
    clearInterval: id => void timers.delete(id),
    tick(ms) {
      const end = now + ms
      for (;;) {
        const due = [...timers.entries()]
          .filter(([, t]) => t.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0]
        if (!due) break
        const [id, timer] = due
        now = timer.at
        if (timer.every === null) timers.delete(id)
        else timer.at += timer.every
        timer.fn()
      }
      now = end
    },
  }
  return clock
}

function setup(visible = true) {
  const clock = fakeClock()
  const state = { visible }
  let calls = 0
  const refresher = createRefresher({
    clock,
    isVisible: () => state.visible,
    refresh: () => void calls++,
  })
  return { clock, state, refresher, calls: () => calls }
}

describe('the refresh of the list (FR-5)', () => {
  it('refreshes each 60 seconds while the window is visible', () => {
    const { clock, refresher, calls } = setup()
    refresher.start()
    clock.tick(59_999)
    expect(calls()).toBe(0)
    clock.tick(1)
    expect(calls()).toBe(1)
    clock.tick(120_000)
    expect(calls()).toBe(3)
  })

  it('sends no request while the window is hidden, for 5 minutes', () => {
    const { clock, state, refresher, calls } = setup()
    refresher.start()
    state.visible = false
    refresher.visibilityChanged()
    clock.tick(5 * 60_000)
    expect(calls()).toBe(0)
  })

  it('refreshes when the window becomes visible again, then each 60 seconds', () => {
    const { clock, state, refresher, calls } = setup(false)
    refresher.start()
    clock.tick(300_000)
    state.visible = true
    refresher.visibilityChanged()
    expect(calls()).toBe(1)
    clock.tick(60_000)
    expect(calls()).toBe(2)
  })

  it('refreshes when the window gets the focus, and starts the 60 seconds again', () => {
    const { clock, refresher, calls } = setup()
    refresher.start()
    clock.tick(30_000)
    refresher.focused()
    expect(calls()).toBe(1)
    clock.tick(59_999)
    expect(calls()).toBe(1)
    clock.tick(1)
    expect(calls()).toBe(2)
  })

  it('refreshes at once with Refresh', () => {
    const { refresher, calls } = setup()
    refresher.start()
    refresher.refreshNow()
    expect(calls()).toBe(1)
  })

  it('stops', () => {
    const { clock, refresher, calls } = setup()
    refresher.start()
    refresher.stop()
    clock.tick(600_000)
    refresher.focused()
    expect(calls()).toBe(0)
  })
})
