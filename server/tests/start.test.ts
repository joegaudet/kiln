// The start of a Vercel instance: each part starts once, and a start that fails runs again at
// the next request, so one failed cold start does not stop the instance.
import { describe, expect, it } from 'vitest'
import { once } from '../src/start.ts'

describe('once', () => {
  it('runs a start that succeeds one time, also for two calls at the same time', async () => {
    let runs = 0
    const start = once(async () => ++runs)
    const [first, second] = await Promise.all([start({}), start({})])
    expect([first, second, await start({})]).toEqual([1, 1, 1])
    expect(runs).toBe(1)
  })

  it('runs a start again after it failed', async () => {
    let runs = 0
    const start = once(async () => {
      runs += 1
      if (runs === 1) throw new Error('the database did not answer')
      return 'started'
    })
    await expect(start({})).rejects.toThrow('the database did not answer')
    expect(await start({})).toBe('started')
    expect(runs).toBe(2)
  })
})
