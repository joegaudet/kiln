import { describe, expect, it } from 'vitest'
import { ago } from '@kiln/pr'

const NOW = Date.UTC(2026, 11, 4, 14, 2)

describe('ago: the time of an event, as the mock-ups say it (FR-10)', () => {
  it('gives seconds, minutes, hours and days', () => {
    expect(ago('2026-12-04T14:01:40Z', NOW)).toBe('20 s ago')
    expect(ago('2026-12-04T13:42:00Z', NOW)).toBe('20 min ago')
    expect(ago('2026-12-03T18:02:00Z', NOW)).toBe('20 h ago')
    expect(ago('2026-12-03T09:10:00Z', NOW)).toBe('1 d ago')
    expect(ago('2026-12-02T09:10:00Z', NOW)).toBe('2 d ago')
  })

  it('gives the date after 30 days, and "now" for a time in the future', () => {
    expect(ago('2026-10-01T09:00:00Z', NOW)).toBe('on 2026-10-01')
    expect(ago('2026-12-04T14:05:00Z', NOW)).toBe('now')
  })
})
