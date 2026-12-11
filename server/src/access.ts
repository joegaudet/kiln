// The access of the Kiln server (plan docs/plans/benchdog-iam.md, D3 and D4): who asks, and the
// checks of Benchdog Authz. Each guard of a route asks `need` for one permission of the policy
// (`policy.ts`). The grants of the store are the one source of truth for the roles.
//
// - The principal of a request: the Kiln session of the bearer header, the session cookie of the
//   dashboard (only on the routes that allow it), or the service token (KILN_BENCHDOG_TOKEN).
// - KILN_OWNERS is a bootstrap: before the first check, the server grants `owner` to each login
//   in it. It never removes a grant.
import { createHash, timingSafeEqual } from 'node:crypto'
import {
  authorize,
  createAuthz,
  memoryEngine,
  type Authz,
  type AuthzStore,
  type Principal,
} from '@benchdog-ts/authz'
import { principalOf as requestPrincipal } from '@benchdog-ts/hono/authz'
import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { parse } from 'hono/utils/cookie'
import type { KilnDatabase } from '@kiln/db'
import {
  BOOTSTRAP_AUDIT,
  KILN_POLICY,
  Role,
  servicePrincipal,
  userPrincipal,
  type Permission,
} from './policy.ts'
import { findSession } from './sessions.ts'

/** The cookie of a dashboard session (D5). Its path is /benchdog. */
export const SESSION_COOKIE = 'kiln_benchdog'

const digest = (value: string) => createHash('sha256').update(value).digest()

/**
 * True when `given` equals `expected`. It compares the SHA-256 of each value with
 * `timingSafeEqual`, so the time does not tell the length or the first different byte.
 */
export function tokenMatches(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected)) && expected !== ''
}

const bearerOf = (request: Request) =>
  /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1]

/**
 * The session of the cookie of the dashboard when the request signs in by it: it has the cookie
 * and no bearer token. Else null.
 */
export function cookieSession(request: Request): string | null {
  if (bearerOf(request)) return null
  return parse(request.headers.get('cookie') ?? '', SESSION_COOKIE)[SESSION_COOKIE] || null
}

export interface AccessOptions {
  db: KilnDatabase
  /** The grants, the roles and the authz audit chain (`pgAuthzStore` on the `pg` pool). */
  store: AuthzStore
  /** The logins of KILN_OWNERS, for the bootstrap. */
  owners: readonly string[]
  /** KILN_BENCHDOG_TOKEN. With no token, no request is the service. */
  serviceToken: string | undefined
  now: () => number
}

export interface Access {
  /** Benchdog Authz with the policy of Kiln. Each check waits for the bootstrap. */
  authz: Authz
  store: AuthzStore
  /** The bootstrap of KILN_OWNERS. It runs once; a bootstrap that fails runs again. */
  ready(): Promise<void>
  /** The principal of a request, or null. Only `cookie: true` reads the session cookie. */
  principalOf(request: Request, options?: { cookie?: boolean }): Promise<Principal | null>
  /** The logins with an `owner` grant and no deny grant, in order: the Benchdog group `owners`. */
  owners(): Promise<string[]>
}

export function createAccess(options: AccessOptions): Access {
  const { store } = options
  let started: Promise<void> | undefined
  const ready = () =>
    (started ??= (async () => {
      for (const login of options.owners)
        await store.grant({ subject: login, role: Role.Owner }, BOOTSTRAP_AUDIT)
    })().catch((error: unknown) => {
      started = undefined
      throw error
    }))

  const authz = createAuthz({
    engine: memoryEngine(KILN_POLICY),
    grants: {
      grantsFor: async subject => (await ready(), store.grantsFor(subject)),
      grant: (grant, audit) => store.grant(grant, audit),
      revoke: (grant, audit) => store.revoke(grant, audit),
      list: async () => (await ready(), store.list()),
    },
  })

  async function principalOf(request: Request, { cookie = false } = {}) {
    const bearer = bearerOf(request)
    if (bearer && options.serviceToken && tokenMatches(bearer, options.serviceToken))
      return servicePrincipal()
    const session = bearer ?? (cookie ? cookieSession(request) : null)
    if (!session) return null
    const user = await findSession(options.db, session, options.now())
    return user ? userPrincipal(user.id) : null
  }

  async function owners() {
    await ready()
    const grants = (await store.list()).filter(
      grant => grant.role === Role.Owner && grant.tenant === undefined && !grant.resource,
    )
    const denied = new Set(grants.filter(g => g.effect === 'deny').map(g => g.subject))
    return [...new Set(grants.filter(g => g.effect !== 'deny').map(g => g.subject))]
      .filter(login => !denied.has(login))
      .sort()
  }

  return { authz, store, ready, principalOf, owners }
}

/** `need` with the access of the app, as the route files get it. */
export type Need = (
  c: Context,
  permission: Permission,
  denied: string,
  team?: string,
) => Promise<string>

/**
 * The guard of a route: the login of the principal when the policy allows `permission` (in the
 * tenant `team`), else a 401 with no principal and a 403 with `denied`. The `authz()` middleware
 * of `@benchdog-ts/hono/authz` reads the principal of the request first.
 */
export async function need(
  c: Context,
  access: Access,
  permission: Permission,
  denied: string,
  team?: string,
): Promise<string> {
  const dot = permission.lastIndexOf('.')
  const outcome = await authorize(access.authz, requestPrincipal(c), permission.slice(dot + 1), {
    kind: permission.slice(0, dot),
    ...(team === undefined ? {} : { tenant: team }),
    attributes: {},
  })
  if (outcome.status === 401) throw new HTTPException(401, { message: 'Sign in first' })
  if (outcome.status === 403) throw new HTTPException(403, { message: denied })
  return outcome.principal.id
}
