import { describe, expect, it } from 'vitest'
import { FakeClock } from '@kiln/host'
import { createRefresher, LOW_POINTS, PointsLedger } from '@kiln/stacks'

const HOUR = 60 * 60_000
const limit = (cost: number, remaining: number) => ({
  cost,
  remaining,
  resetAt: '2026-12-04T15:00:00Z',
})

describe('the GitHub points of each account (NFR-6)', () => {
  it('keeps the points that remain, and the cost of the last hour', () => {
    const points = new PointsLedger()
    points.record('joegaudet', limit(2, 4980), 0)
    points.record('joegaudet', limit(1, 4979), 30 * 60_000)
    points.record('octo', limit(5, 3000), 30 * 60_000)

    expect(points.remaining('joegaudet')).toBe(4979)
    expect(points.usedInHour('joegaudet', 30 * 60_000)).toBe(3)
    expect(points.usedInHour('joegaudet', HOUR + 1)).toBe(1)
    expect(points.remaining('nobody')).toBeNull()
  })

  it('is low when 100 points or less remain', () => {
    const points = new PointsLedger()
    points.record('joegaudet', limit(1, LOW_POINTS + 1), 0)
    expect(points.isLow('joegaudet')).toBe(false)
    points.record('joegaudet', limit(1, LOW_POINTS), 1)
    expect(points.isLow('joegaudet')).toBe(true)
    expect(points.isLow('nobody')).toBe(false)
  })

  it('a query with no rateLimit changes nothing', () => {
    const points = new PointsLedger()
    points.record('joegaudet', null, 0)
    expect(points.remaining('joegaudet')).toBeNull()
  })
})

describe('the refresh with few points (NFR-6)', () => {
  it('the timer and the focus do not refresh while the points are low, and Refresh does', () => {
    const clock = new FakeClock()
    let low = true
    let calls = 0
    const refresher = createRefresher({
      clock,
      isVisible: () => true,
      canRefresh: () => !low,
      refresh: () => void calls++,
    })
    refresher.start()
    clock.tick(60_000)
    refresher.focused()
    expect(calls).toBe(0)
    refresher.refreshNow()
    expect(calls).toBe(1)
    low = false
    clock.tick(60_000)
    expect(calls).toBe(2)
  })
})
