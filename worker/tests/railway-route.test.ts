import { describe, expect, it } from 'vitest'
import type { PrEnvironment, RailwayPort } from '../src/railway.ts'
import { handle } from '../src/routes.ts'
import { deps, ORIGIN } from './support.ts'

const TOKEN = 'rw_7d0c1f3e-railway-test'
const PROJECT = 'b1d2c3e4-0000-4000-8000-000000000001'

/** A PR environment in the shape of `prEnvironments` of @railyard-ts/core. */
const ENVIRONMENT: PrEnvironment = {
  id: 'env-12',
  name: 'kiln-pr-12',
  pr: { number: 12, repo: 'joegaudet/kiln', title: 'Add X', branch: 'feat/x' },
  status: 'FAILED',
  url: 'https://kiln-auth-pr-12.up.railway.app',
  services: [
    {
      serviceId: 'svc-a',
      name: 'kiln-auth',
      deploymentId: 'dep-1',
      status: 'SUCCESS',
      url: 'https://kiln-auth-pr-12.up.railway.app',
    },
    { serviceId: 'svc-b', name: 'kiln-web', deploymentId: 'dep-2', status: 'FAILED', url: null },
  ],
}

/** A fake Railway port: it answers from a list and keeps each call. */
function fakeRailway(answer: PrEnvironment[] | Error) {
  const calls: { token: string; projectId: string }[] = []
  const port: RailwayPort = {
    prEnvironments: async (token, projectId) => {
      calls.push({ token, projectId })
      if (answer instanceof Error) throw answer
      return answer
    },
  }
  return { port, calls }
}

function call(
  body: unknown,
  { origin = ORIGIN, token = TOKEN }: { origin?: string; token?: string | null } = {},
) {
  return new Request('https://kiln-auth.ember-workbench.dev/railway/environments', {
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      ...(token === null ? {} : { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  })
}

describe('POST /railway/environments', () => {
  it('gives the PR environments of the project, with the logs page of the first failed service', async () => {
    const railway = fakeRailway([ENVIRONMENT])
    const { deps: d, logs } = deps([])
    const res = await handle(call({ projectId: PROJECT }), { ...d, railway: railway.port })
    expect(res.status).toBe(200)
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({
      environments: [
        {
          pr: { number: 12, repo: 'joegaudet/kiln', branch: 'feat/x' },
          status: 'FAILED',
          url: 'https://kiln-auth-pr-12.up.railway.app',
          logsUrl: `https://railway.com/project/${PROJECT}/service/svc-b?environmentId=env-12&id=dep-2`,
        },
      ],
    })
    expect(railway.calls).toEqual([{ token: TOKEN, projectId: PROJECT }])
    expect(logs.join('\n')).not.toContain(TOKEN)
  })

  it('links the logs of the first service with a deploy when each service is live', async () => {
    const live = {
      ...ENVIRONMENT,
      status: 'SUCCESS' as const,
      services: [ENVIRONMENT.services[0]!],
    }
    const { deps: d } = deps([])
    const res = await handle(call({ projectId: PROJECT }), {
      ...d,
      railway: fakeRailway([live]).port,
    })
    const [environment] = (await res.json()).environments
    expect(environment.logsUrl).toBe(
      `https://railway.com/project/${PROJECT}/service/svc-a?environmentId=env-12&id=dep-1`,
    )
  })

  it('gives no logs page for an environment with no deploy', async () => {
    const none = { ...ENVIRONMENT, status: null, url: null, services: [] }
    const { deps: d } = deps([])
    const res = await handle(call({ projectId: PROJECT }), {
      ...d,
      railway: fakeRailway([none]).port,
    })
    expect((await res.json()).environments[0]).toMatchObject({ status: null, logsUrl: null })
  })

  it('answers a preflight that permits the authorization header', async () => {
    const { deps: d } = deps([])
    const res = await handle(
      new Request('https://kiln-auth.ember-workbench.dev/railway/environments', {
        method: 'OPTIONS',
        headers: { origin: ORIGIN },
      }),
      { ...d, railway: fakeRailway([]).port },
    )
    expect(res.status).toBe(204)
    expect(res.headers.get('access-control-allow-headers')).toBe('content-type, authorization')
  })

  it('refuses an origin that is not allowed, and does not call Railway', async () => {
    const railway = fakeRailway([])
    const { deps: d } = deps([])
    const res = await handle(call({ projectId: PROJECT }, { origin: 'https://evil.test' }), {
      ...d,
      railway: railway.port,
    })
    expect(res.status).toBe(403)
    expect(railway.calls).toEqual([])
  })

  it.each([
    ['no token', { projectId: PROJECT }, null],
    ['no project', {}, TOKEN],
    ['a project ID that is too long', { projectId: 'x'.repeat(200) }, TOKEN],
  ])('refuses a call with %s with 400', async (_, body, token) => {
    const railway = fakeRailway([])
    const { deps: d } = deps([])
    const res = await handle(call(body, { token }), { ...d, railway: railway.port })
    expect(res.status).toBe(400)
    expect(railway.calls).toEqual([])
  })

  it('answers 502 with no text of Railway when Railway fails', async () => {
    const { deps: d } = deps([])
    const res = await handle(call({ projectId: PROJECT }), {
      ...d,
      railway: fakeRailway(new Error(`Not Authorized ${TOKEN}`)).port,
    })
    expect(res.status).toBe(502)
    expect(JSON.stringify(await res.json())).not.toContain(TOKEN)
  })

  it('answers 501 on a worker with no Railway', async () => {
    const { deps: d } = deps([])
    const res = await handle(call({ projectId: PROJECT }), d)
    expect(res.status).toBe(501)
  })
})
