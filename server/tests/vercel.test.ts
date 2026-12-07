// The server as Vercel functions: vercel.json sends /session and /health to `api/`, so a
// function can see the path with the /api prefix. The handler removes it, as in the worker.
import { beforeAll, describe, expect, it } from 'vitest'
import type { KilnDatabase } from '@kiln/db'
import { withoutApiPrefix } from '../src/vercel.ts'
import { migratedDatabase, serverDeps } from './support.ts'
import { createApp } from '../src/app.ts'

describe('the Vercel adapter', () => {
  let db: KilnDatabase
  beforeAll(async () => {
    db = (await migratedDatabase()).db
  }, 30_000)

  it('serves /api/health as /health', async () => {
    const { deps, logs } = serverDeps(db, [])
    const res = await withoutApiPrefix(createApp(deps))(
      new Request('https://kiln-server.vercel.app/api/health'),
    )
    expect(res.status).toBe(200)
    expect(logs[0]).toMatch(/^GET \/health 200/)
  })
})
