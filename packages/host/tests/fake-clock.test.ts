import { describe, expect, it } from 'vitest'
import { FakeClock } from '@kiln/host'

describe('FakeClock', () => {
  it('runs an interval each time its period passes, and no real time passes', () => {
    const clock = new FakeClock(1_000)
    const at: number[] = []
    clock.setInterval(() => at.push(clock.now()), 60_000)

    clock.tick(150_000)

    expect(at).toEqual([61_000, 121_000])
    expect(clock.now()).toBe(151_000)
  })

  it('runs a timeout once, and a cleared timer never', () => {
    const clock = new FakeClock()
    const fired: string[] = []
    clock.setTimeout(() => fired.push('once'), 10)
    const id = clock.setInterval(() => fired.push('cleared'), 10)
    clock.clearInterval(id)
    const timeout = clock.setTimeout(() => fired.push('cleared timeout'), 10)
    clock.clearTimeout(timeout)

    clock.tick(100)

    expect(fired).toEqual(['once'])
  })

  it('counts the timers that wait', () => {
    const clock = new FakeClock()
    clock.setInterval(() => {}, 10)
    clock.setTimeout(() => {}, 10)
    expect(clock.pending()).toBe(2)
    clock.tick(10)
    expect(clock.pending()).toBe(1)
  })
})
