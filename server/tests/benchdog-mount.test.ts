// The Benchdog of the Kiln server (the owner's decision of 2026-12-11): the server of your own
// mounts the admin API of Benchdog at /benchdog/api, with its store on the Kiln Postgres. With no
// KILN_BENCHDOG_URL, Operate and GET /flags call it in process. At the start, the server makes
// each flag of Kiln that the store does not have. Each audit entry goes to the tracker, as
// POST /hooks/benchdog does. No test calls the network: the fetch of the deps throws.
import { beforeEach, describe, expect, it } from 'vitest'
import { KyselyStore } from '@benchdog-ts/kysely'
import type { Flag } from '@benchdog-ts/core'
import type { KilnDatabase } from '@kiln/db'
import { KILN_FLAG_KEYS } from '@kiln/flags/kiln-flags'
import type { ReleaseStep } from '@kiln/tracker-docs'
import { createApp, type ServerDeps } from '../src/app.ts'
import { benchdogMount, prepareBenchdog, seedFlags, teamGroup } from '../src/benchdog-mount.ts'
import { readStandaloneEnv, standaloneManifest } from '../src/config.ts'
import { migrateBenchdog } from '../src/migrate.ts'
import { createSession } from '../src/sessions.ts'
import { ENV, ORIGIN, emptyDatabase, migratedDatabase, serverDeps, T0 } from './support.ts'
import { migrateServer } from '../src/migrate.ts'

const ADMIN_TOKEN = 'bd_admin_0123456789abcdef'
const SERVER = 'https://kiln-api.example.com'

const OWN_ENV = { ...ENV, KILN_OWNERS: 'joegaudet' }

interface Released {
  flag: string
  step: ReleaseStep
  at: number
}

/** A fake tracker that keeps each release of a flag (the moves of FR-20). */
function fakeTracker() {
  const released: Released[] = []
  let wake: (() => void) | undefined
  return {
    released,
    /** Resolves at the next release. */
    next: () => new Promise<void>(resolve => (wake = resolve)),
    tracker: {
      movePullRequest: async () => ({ moved: [] }),
      fileOps: async () => null,
      releaseFlag: async (flag: string, step: ReleaseStep, at: number) => {
        released.push({ flag, step, at })
        wake?.()
        return { moved: [] }
      },
    } as unknown as NonNullable<ServerDeps['tracker']>,
  }
}

describe('the Benchdog of the server of your own', () => {
  let db: KilnDatabase
  let owner: string
  let member: string
  let other: string
  beforeEach(async () => {
    db = (await migratedDatabase()).db
    await migrateBenchdog(db)
    await db.insertInto('kiln_team_members').values({ team: 'WB', login: 'monalisa' }).execute()
    owner = (await createSession(db, { login: 'joegaudet', node_id: 'U_1' }, T0)).session
    member = (await createSession(db, { login: 'monalisa', node_id: 'U_2' }, T0)).session
    other = (await createSession(db, { login: 'octocat', node_id: 'U_3' }, T0)).session
  }, 30_000)

  /** The app with the mounted Benchdog. Each call of the fetch of the deps is a network call. */
  function server(source: Record<string, string> = OWN_ENV, token: string | null = ADMIN_TOKEN) {
    const { deps } = serverDeps(db, [], source)
    const network: string[] = []
    deps.fetch = (async (input: string | URL | Request) => {
      network.push(String(input))
      throw new TypeError('fetch failed')
    }) as typeof fetch
    const fake = fakeTracker()
    deps.tracker = fake.tracker
    const mount = benchdogMount({ db, token: token ?? undefined, flagEnv: deps.flagEnv })
    if (mount) deps.benchdog = mount
    return { app: createApp(deps), mount, network, ...fake }
  }

  const request = (path: string, init: RequestInit & { session?: string; token?: string } = {}) => {
    const { session, token, ...rest } = init
    const bearer = session ?? token
    return new Request(`${SERVER}${path}`, {
      ...rest,
      headers: {
        ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
        ...(rest.body ? { 'content-type': 'application/json' } : {}),
      },
    })
  }

  it('serves the admin API at /benchdog/api only with the admin token', async () => {
    const { app } = server()
    const environments = await app.fetch(
      request('/benchdog/api/environments', { token: ADMIN_TOKEN }),
    )
    expect(environments.status).toBe(200)
    expect(await environments.json()).toEqual(
      expect.objectContaining({
        environments: [expect.objectContaining({ name: 'production' })],
      }),
    )
    expect((await app.fetch(request('/benchdog/api/environments'))).status).toBe(401)
    const wrong = await app.fetch(request('/benchdog/api/environments', { token: 'bd_wrong' }))
    expect(wrong.status).toBe(401)
    // A session of Kiln is not the admin token.
    expect(
      (await app.fetch(request('/benchdog/api/environments', { session: owner }))).status,
    ).toBe(401)
  })

  it('does not mount Benchdog with no admin token', async () => {
    const { app, mount } = server(OWN_ENV, null)
    expect(mount).toBeNull()
    const res = await app.fetch(request('/benchdog/api/environments', { token: ADMIN_TOKEN }))
    expect(res.status).toBe(404)
  })

  it('reads the admin token as a secret of the server of your own', () => {
    expect(standaloneManifest.keys.KILN_BENCHDOG_ADMIN_TOKEN.kind).toBe('secret')
    expect(readStandaloneEnv({}).KILN_BENCHDOG_ADMIN_TOKEN).toBeUndefined()
    expect(
      readStandaloneEnv({ KILN_BENCHDOG_ADMIN_TOKEN: ADMIN_TOKEN }).KILN_BENCHDOG_ADMIN_TOKEN,
    ).toBe(ADMIN_TOKEN)
  })

  it('makes each flag of Kiln on for the owners and the members of each team, off for others', async () => {
    const { app, mount, network } = server()
    expect(await seedFlags(mount!, { db })).toEqual([...KILN_FLAG_KEYS])
    const set = await mount!.store.load('production')
    expect(Object.keys(set.flags).sort()).toEqual([...KILN_FLAG_KEYS].sort())
    expect(set.flags['tracker.issues']).toEqual({
      key: 'tracker.issues',
      enabled: true,
      tags: ['client'],
      gates: { groups: ['owners', teamGroup('WB')] },
    })

    const flagsOf = async (session?: string) => {
      const res = await app.fetch(
        new Request(`${SERVER}/flags`, {
          headers: { origin: ORIGIN, ...(session ? { authorization: `Bearer ${session}` } : {}) },
        }),
      )
      expect(res.status).toBe(200)
      const body = (await res.json()) as { flags: Record<string, { value: unknown }> }
      return Object.fromEntries(Object.entries(body.flags).map(([key, flag]) => [key, flag.value]))
    }
    const on = Object.fromEntries(KILN_FLAG_KEYS.map(key => [key, true]))
    const off = Object.fromEntries(KILN_FLAG_KEYS.map(key => [key, false]))
    expect(await flagsOf(owner)).toEqual(on)
    expect(await flagsOf(member)).toEqual(on)
    expect(await flagsOf(other)).toEqual(off)
    expect(await flagsOf()).toEqual(off)
    // The calls stay in the process.
    expect(network).toEqual([])
  })

  it('never changes a flag that exists, so a change in the console stays', async () => {
    const { mount } = server()
    const changed: Flag = { key: 'tracker.operate', enabled: true, gates: { boolean: true } }
    await mount!.store.write(
      'production',
      { kind: 'putFlag', flag: changed },
      { actor: { id: 'joegaudet' }, source: 'dashboard', reason: 'on for everyone' },
    )
    const made = await seedFlags(mount!, { db })
    expect(made).not.toContain('tracker.operate')
    expect(made).toHaveLength(KILN_FLAG_KEYS.length - 1)
    expect((await mount!.store.load('production')).flags['tracker.operate']).toEqual(changed)
    // A second start makes nothing.
    expect(await seedFlags(mount!, { db })).toEqual([])
  })

  it('keeps the flags in the Kiln Postgres, in the tables of @benchdog-ts/kysely', async () => {
    const { mount } = server()
    await seedFlags(mount!, { db })
    const flags = await new KyselyStore(db as never).load('production')
    expect(Object.keys(flags.flags)).toHaveLength(KILN_FLAG_KEYS.length)
  })

  it('shows the mounted Benchdog in Operate, and steps a rollout in process', async () => {
    const { app, mount, network, released, next } = server()
    await seedFlags(mount!, { db })
    const operate = await app.fetch(
      new Request(`${SERVER}/operate`, {
        headers: { origin: ORIGIN, authorization: `Bearer ${owner}` },
      }),
    )
    expect(operate.status).toBe(200)
    const answer = (await operate.json()) as {
      flags: { key: string; source: string; groups: string[] }[]
      sources: { kind: string; connected: boolean }[]
    }
    expect(answer.sources).toContainEqual(
      expect.objectContaining({ kind: 'benchdog', connected: true }),
    )
    expect(answer.flags.map(flag => flag.key)).toEqual([...KILN_FLAG_KEYS].sort())
    expect(answer.flags[0]!.groups).toEqual(['owners', 'team:WB'])

    // The audit sink sends the entry of the step to the tracker, as POST /hooks/benchdog does.
    const sent = next()
    const step = await app.fetch(
      new Request(`${SERVER}/operate/flags/tracker.cycles/step`, {
        method: 'POST',
        headers: { origin: ORIGIN, authorization: `Bearer ${owner}` },
      }),
    )
    expect(step.status).toBe(200)
    await sent
    expect(released).toEqual([
      expect.objectContaining({ flag: 'tracker.cycles', step: expect.anything() }),
    ])
    const audit = await mount!.store.auditLog('production')
    expect(audit.at(-1)).toEqual(
      expect.objectContaining({
        flag: 'tracker.cycles',
        reason: 'joegaudet stepped tracker.cycles to 5% in Kiln',
      }),
    )
    expect(network).toEqual([])
  })

  it('uses KILN_BENCHDOG_URL when it is set, not the mounted Benchdog', async () => {
    const { app, network } = server({
      ...OWN_ENV,
      KILN_BENCHDOG_URL: 'https://benchdog.example.com/benchdog/api',
      KILN_BENCHDOG_TOKEN: 'bd_other_0123456789',
    })
    const res = await app.fetch(
      new Request(`${SERVER}/flags`, {
        headers: { origin: ORIGIN, authorization: `Bearer ${owner}` },
      }),
    )
    expect(await res.json()).toEqual({ generatedAt: new Date(T0).toISOString(), flags: {} })
    expect(network).toEqual([
      'https://benchdog.example.com/benchdog/api/environments/production/flags',
    ])
  })
})

describe('the start of the mounted Benchdog', () => {
  it('runs the Benchdog migrations, then makes the flags, before the port opens', async () => {
    const { db, pglite } = await emptyDatabase()
    await migrateServer(db, pglite)
    const mount = benchdogMount({
      db,
      token: ADMIN_TOKEN,
      flagEnv: serverDeps(db, [], OWN_ENV).deps.flagEnv,
    })!
    expect(await prepareBenchdog(mount, { db, migrations: db })).toEqual({
      migrations: ['2026_12_06_benchdog_tables', '2026_12_07_benchdog_metrics'],
      made: [...KILN_FLAG_KEYS],
    })
    expect(await prepareBenchdog(mount, { db, migrations: db })).toEqual({
      migrations: [],
      made: [],
    })
  }, 30_000)
})
