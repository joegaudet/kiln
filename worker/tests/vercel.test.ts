import { describe, expect, it } from 'vitest'
import { createHandler } from '../src/vercel.ts'
import { deps, ORIGIN } from './support.ts'

describe('the Vercel adapter', () => {
  it('serves /api/auth/token as /auth/token, the path of the plan', async () => {
    const { deps: d, logs } = deps([])
    const handler = createHandler(d)
    const res = await handler(
      new Request('https://kiln-auth.ember-workbench.dev/api/auth/token', {
        method: 'OPTIONS',
        headers: { origin: ORIGIN },
      }),
    )
    expect(res.status).toBe(204)
    expect(logs[0]).toMatch(/^OPTIONS \/auth\/token 204/)
  })

  it('keeps a path with no /api prefix', async () => {
    const { deps: d, logs } = deps([])
    await createHandler(d)(new Request('https://kiln-auth.ember-workbench.dev/nothing'))
    expect(logs[0]).toMatch(/^GET \/nothing 404/)
  })
})
