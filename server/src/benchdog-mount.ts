// The Benchdog of the Kiln server (the owner's decision of 2026-12-11). The server of your own
// mounts the admin API of Benchdog at /benchdog/api with `benchdog` of @benchdog-ts/hono. The
// store is `KyselyStore` of @benchdog-ts/kysely on the Kiln Postgres, and `migrateBenchdog`
// (migrate.ts) makes its tables before the port opens. With no KILN_BENCHDOG_URL, Operate and
// GET /flags call the mounted API in process (`inProcess`). The audit sink of the store sends
// each entry to the tracker, as POST /hooks/benchdog does (`benchdogHook`).
import { createHash, timingSafeEqual } from 'node:crypto'
import {
  CLIENT_TAG,
  withAuditSinks,
  type AuditEntry,
  type Flag,
  type FlagStore,
  type MetricStore,
} from '@benchdog-ts/core'
import { benchdog, type User } from '@benchdog-ts/hono'
import { KyselyMetricStore, KyselyStore } from '@benchdog-ts/kysely'
import type { Hono } from 'hono'
import type { Kysely } from 'kysely'
import type { KilnDatabase } from '@kiln/db'
import type { FlagEnv } from '@kiln/flags'
import { KILN_FLAG_KEYS } from '@kiln/flags/kiln-flags'
import { migrateBenchdog } from './migrate.ts'

/** The path of the admin API of the mounted Benchdog. */
export const BENCHDOG_API = '/benchdog/api'

/**
 * The base URL of the in-process calls. The host `benchdog.in-process` never resolves: the fetch
 * of `inProcess` sends each call with it to the app, and no call leaves the process.
 */
export const IN_PROCESS_URL = `http://benchdog.in-process${BENCHDOG_API}`

/** The user of the admin token. Benchdog writes it into each audit entry. */
const KILN_USER: User = { id: 'kiln', name: 'Kiln' }

/** The Benchdog group of the members of a Kiln team (`kiln_team_members`). */
export const teamGroup = (team: string) => `team:${team}`

export interface BenchdogMount {
  /** KILN_BENCHDOG_ADMIN_TOKEN: the bearer token of the admin API. */
  token: string
  /** The environment of the flags of Kiln: KILN_FLAGS_ENVIRONMENT. */
  environment: string
  store: FlagStore
  /** The samples and the guards of POST /metrics (FR-18). */
  metrics: MetricStore
}

export interface BenchdogMountOptions {
  db: KilnDatabase
  token: string | undefined
  flagEnv: FlagEnv
}

/** The mounted Benchdog on the Kiln Postgres, or null with no admin token. */
export function benchdogMount({ db, token, flagEnv }: BenchdogMountOptions): BenchdogMount | null {
  if (!token?.trim()) return null
  // The Benchdog stores take a Kysely of their own tables. The Kiln database has them after
  // `migrateBenchdog`, but its type does not name them.
  const kysely = db as unknown as ConstructorParameters<typeof KyselyStore>[0]
  return {
    token,
    environment: flagEnv.KILN_FLAGS_ENVIRONMENT,
    store: new KyselyStore(kysely),
    metrics: new KyselyMetricStore(kysely as ConstructorParameters<typeof KyselyMetricStore>[0]),
  }
}

const digest = (value: string) => createHash('sha256').update(value).digest()

/** True when the bearer token of the request is the admin token, in constant time. */
function hasToken(request: Request, token: string): boolean {
  const sent = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1]
  return sent !== undefined && timingSafeEqual(digest(sent), digest(token))
}

export interface MountRoutesOptions {
  owners: readonly string[]
  /** Each new audit entry, after its write. */
  onAudit: (entry: AuditEntry) => Promise<void>
  log: (line: string) => void
}

/** Mounts the admin API at /benchdog/api. The admin token gives the role admin. */
export function mountBenchdog(app: Hono, mount: BenchdogMount, options: MountRoutesOptions) {
  const store = withAuditSinks(mount.store, [{ send: options.onAudit }], {
    // The log names the entry, never the reason or the flag state.
    onError: (_error, entry) =>
      options.log(`benchdog sink ${entry.seq} ${entry.action} ${entry.flag ?? '-'}: failed`),
  })
  app.all(
    `${BENCHDOG_API}/*`,
    benchdog({
      store,
      metrics: mount.metrics,
      environments: [{ name: mount.environment }],
      authenticate: request => (hasToken(request, mount.token) ? KILN_USER : null),
      roleFor: () => 'admin',
      groups: { owners: actor => options.owners.includes(actor.id) },
      basePath: BENCHDOG_API,
      backend: 'kysely',
    }),
  )
}

/**
 * The flag settings and the fetch of the server with the mounted Benchdog as its Benchdog. A call
 * to `IN_PROCESS_URL` goes to the app in process. Each other call goes to `fetch`.
 */
export function inProcess(
  app: Hono,
  mount: BenchdogMount,
  flagEnv: FlagEnv,
  fetch: typeof globalThis.fetch,
): { flagEnv: FlagEnv; fetch: typeof globalThis.fetch } {
  const own = (async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init)
    return request.url.startsWith(`${IN_PROCESS_URL}/`) ? app.fetch(request) : fetch(input, init)
  }) as typeof globalThis.fetch
  return {
    flagEnv: { ...flagEnv, KILN_BENCHDOG_URL: IN_PROCESS_URL, KILN_BENCHDOG_TOKEN: mount.token },
    fetch: own,
  }
}

export interface SeedOptions {
  db: KilnDatabase
}

/**
 * Makes each flag of Kiln that the store does not have: on for the group `owners`
 * (KILN_OWNERS) and for the group of each team in `kiln_team_members`, off for each other
 * user. It never changes a flag that exists, so a change in the console stays. Gives the keys of
 * the new flags.
 */
export async function seedFlags(mount: BenchdogMount, { db }: SeedOptions): Promise<string[]> {
  const teams = await db
    .selectFrom('kiln_team_members')
    .select('team')
    .distinct()
    .orderBy('team')
    .execute()
  const groups = ['owners', ...teams.map(row => teamGroup(row.team))]
  const made: string[] = []
  for (const key of KILN_FLAG_KEYS) {
    // shortcut: two servers that start at the same time can both make a flag. The second write
    // gives the same flag, so only the audit log shows it. Kiln runs one server.
    const { flags } = await mount.store.load(mount.environment)
    if (flags[key]) continue
    const flag: Flag = { key, enabled: true, tags: [CLIENT_TAG], gates: { groups } }
    await mount.store.write(
      mount.environment,
      { kind: 'putFlag', flag },
      { actor: KILN_USER, source: 'code', reason: 'Kiln makes its flags at the start' },
    )
    made.push(key)
  }
  return made
}

export interface PrepareOptions<DB> {
  db: KilnDatabase
  /** A Kysely on a session of its own (the migration URL): the Migrator takes a session lock. */
  migrations: Kysely<DB>
}

/**
 * The start of the mounted Benchdog, before the port opens: the Benchdog migrations, then the
 * flags of Kiln that the store does not have.
 */
export async function prepareBenchdog<DB>(mount: BenchdogMount, options: PrepareOptions<DB>) {
  const migrations = await migrateBenchdog(options.migrations)
  return { migrations, made: await seedFlags(mount, { db: options.db }) }
}
