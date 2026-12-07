// POST /metrics: the app sends counters and timings for each flag variation, and the server
// sends them on to Benchdog (Kiln Tracker FR-18, WI-18). The route of Benchdog is POST /metrics
// of its admin API (spec/openapi.yaml of joegaudet/benchdog, PR #136): at most 500 samples, and
// each metric matches ^[a-z0-9][a-z0-9._-]{0,63}$. The token of Benchdog stays on the server.
import { beforeEach, describe, expect, it } from 'vitest'
import type { KilnDatabase } from '@kiln/db'
import { createApp } from '../src/app.ts'
import { createSession } from '../src/sessions.ts'
import { ENV, migratedDatabase, ORIGIN, serverDeps } from './support.ts'
import { T0 } from './support.ts'

const BENCHDOG = 'https://benchdog.example.com/benchdog/api'
const SOURCE = {
  ...ENV,
  KILN_BENCHDOG_URL: BENCHDOG,
  KILN_BENCHDOG_TOKEN: 'bd_0123456789abcdef',
}

const sample = (metric = 'client.errors') => ({
  flag: 'tracker.issues',
  variation: 'on',
  metric,
  count: 1,
  sum: 2,
})

describe('POST /metrics', () => {
  let db: KilnDatabase
  let session: string
  beforeEach(async () => {
    db = (await migratedDatabase()).db
    session = (await createSession(db, { login: 'octocat', node_id: 'U_2' }, T0)).session
  }, 30_000)

  function server(source: Record<string, string> = SOURCE, status = 204) {
    const calls: { url: string; method?: string; auth: string | null; body: unknown }[] = []
    const { deps } = serverDeps(db, [], source)
    deps.fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
      calls.push({
        url: String(input),
        method: init.method,
        auth: new Headers(init.headers).get('authorization'),
        body: JSON.parse(init.body as string) as unknown,
      })
      return new Response(null, { status })
    }) as typeof fetch
    return { app: createApp(deps), calls }
  }

  const post = (body: unknown, auth: string | null = session) =>
    new Request('https://kiln-server.vercel.app/metrics', {
      method: 'POST',
      headers: {
        origin: ORIGIN,
        'content-type': 'application/json',
        ...(auth ? { authorization: `Bearer ${auth}` } : {}),
      },
      body: JSON.stringify(body),
    })

  it('sends the samples to Benchdog for the environment of the flags, with its token', async () => {
    const { app, calls } = server()
    const res = await app.fetch(post({ samples: [sample(), sample('route.load-ms')] }))
    expect(res.status).toBe(204)
    expect(calls).toEqual([
      {
        url: `${BENCHDOG}/metrics`,
        method: 'POST',
        auth: 'Bearer bd_0123456789abcdef',
        body: { environment: 'production', samples: [sample(), sample('route.load-ms')] },
      },
    ])
  })

  it('answers 401 with no session, and sends nothing', async () => {
    const { app, calls } = server()
    expect((await app.fetch(post({ samples: [sample()] }, null))).status).toBe(401)
    expect(calls).toEqual([])
  })

  it('answers 400 for a bad metric name, a negative count, no sample or 501 samples', async () => {
    const { app, calls } = server()
    for (const samples of [
      [sample('Client Errors')],
      [{ ...sample(), count: -1 }],
      [],
      Array.from({ length: 501 }, () => sample()),
    ])
      expect((await app.fetch(post({ samples }))).status).toBe(400)
    expect(calls).toEqual([])
  })

  it('drops the samples when the server has no Benchdog', async () => {
    const { app, calls } = server(ENV)
    expect((await app.fetch(post({ samples: [sample()] }))).status).toBe(204)
    expect(calls).toEqual([])
  })

  it('answers 502 when Benchdog refuses the samples', async () => {
    const { app } = server(SOURCE, 422)
    expect((await app.fetch(post({ samples: [sample()] }))).status).toBe(502)
  })
})
