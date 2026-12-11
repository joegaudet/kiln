// The members of a team and their roles (Kiln Tracker FR-29, WI-26). The table
// `kiln_team_members` lets a login into the room of the team. The role goes into the team
// document too, so `checkChange` refuses the same writes in the app and on the server.
//
// Each team is private: only a member joins its room, reads it in GET /teams, GET /cycles,
// GET /export and the search. Kiln has no workspace membership above the GitHub sign-in, so a
// public team would be open to any GitHub user (the PR of WI-26 records this choice).
import type { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { PREFIX } from '@kiln/tracker'
import { TeamRole } from '@kiln/tracker-docs'
import { defineValue, readValue, text } from '@kiln/github'
import type { KilnDatabase } from '@kiln/db'
import { sameGrant, type AuthzStore, type StoreAuditInput } from '@benchdog-ts/authz'
import { owners } from './config.ts'
import type { ServerDeps } from './app.ts'
import type { Need } from './access.ts'
import { Permission, TEAM_ROLES, teamGrant } from './policy.ts'
import type { Tracker } from './tracker.ts'

const MemberValue = defineValue<{ login: string; role: string }>('team-member', {
  login: text(),
  role: text(),
})

/** A GitHub login: 1 to 39 letters, digits and single hyphens. */
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/

export type MemberTracker = Pick<Tracker, 'setRole'>

export interface Guards {
  loginOf: (header: string | undefined) => Promise<string | null>
  need: Need
}

const ADMINS_ONLY = 'Owners and admins of the team only'

/**
 * Makes the grant of `role` the one team role of `login` in `team` (D3: the grants are the one
 * source of truth for the roles). With null, it removes each team role of the login in the team.
 * A deny grant and the grants of other teams stay.
 */
export async function writeTeamRole(
  store: AuthzStore,
  team: string,
  login: string,
  role: TeamRole | null,
  audit: StoreAuditInput,
): Promise<void> {
  const next = role ? teamGrant(team, login, role.value) : null
  for (const grant of await store.grantsFor(login))
    if (
      grant.tenant === team &&
      !grant.resource &&
      grant.effect !== 'deny' &&
      (TEAM_ROLES as readonly string[]).includes(grant.role) &&
      !(next && sameGrant(grant, next))
    )
      await store.revoke(grant, audit)
  if (next) await store.grant(next, audit)
}

export const teamParam = (team: string): string => {
  if (!PREFIX.test(team)) throw new HTTPException(404, { message: 'No such team' })
  return team
}

/** The role of `login` in `team`, or null for a login that is not a member. */
export async function memberRole(
  db: KilnDatabase,
  team: string,
  login: string,
): Promise<TeamRole | null> {
  const row = await db
    .selectFrom('kiln_team_members')
    .select('role')
    .where('team', '=', team)
    .where('login', '=', login)
    .executeTakeFirst()
  return row ? (TeamRole.valueFor(row.role) ?? TeamRole.Member) : null
}

/**
 * The login of the request when it is an owner of `KILN_OWNERS` or an admin of the team, else a
 * 401 with no session and a 403 for another user.
 */
export async function adminOf(
  deps: ServerDeps,
  guards: Guards,
  header: string | undefined,
  team: string,
) {
  const login = await guards.loginOf(header)
  if (login === null) throw new HTTPException(401, { message: 'Sign in first' })
  if (owners(deps.env).includes(login)) return login
  if ((await memberRole(deps.db, team, login)) === TeamRole.Admin) return login
  throw new HTTPException(403, { message: 'Owners and admins of the team only' })
}

export function memberRoutes(app: Hono, deps: ServerDeps, guards: Guards): void {
  const tracker = () => {
    const found = deps.tracker as Partial<MemberTracker> | undefined
    if (!found?.setRole) throw new HTTPException(503, { message: 'The server has no tracker' })
    return found as MemberTracker
  }

  // The members of the team, for each member of the team and the owners.
  app.get('/teams/:team/members', async c => {
    const team = teamParam(c.req.param('team'))
    await guards.need(c, Permission.MemberRead, 'Members of the team only', team)
    const rows = await deps.db
      .selectFrom('kiln_team_members')
      .select(['login', 'role'])
      .where('team', '=', team)
      .orderBy('login')
      .execute()
    return c.json({ members: rows })
  })

  // Adds a member with a role, or changes the role (owners and admins).
  app.post('/teams/:team/members', async c => {
    const team = teamParam(c.req.param('team'))
    const by = await guards.need(c, Permission.MemberWrite, ADMINS_ONLY, team)
    let member: { login: string; role: TeamRole | undefined }
    try {
      const read = readValue(MemberValue, await c.req.json()).value
      member = { login: read.login, role: TeamRole.valueFor(read.role) }
    } catch {
      member = { login: '', role: undefined }
    }
    if (!LOGIN.test(member.login) || !member.role)
      throw new HTTPException(400, {
        message: 'Send { "login": "<GitHub login>", "role": "admin" | "member" | "guest" }',
      })
    const row = { team, login: member.login, role: member.role.value }
    await deps.db
      .insertInto('kiln_team_members')
      .values(row)
      .onConflict(conflict => conflict.columns(['team', 'login']).doUpdateSet({ role: row.role }))
      .execute()
    await writeTeamRole(deps.grants, team, member.login, member.role, {
      actor: { id: by },
      source: 'api',
      reason: `POST /teams/${team}/members: ${row.role}`,
    })
    // A member keeps no role key: the document reads no role as Member.
    await tracker().setRole(
      team,
      member.login,
      member.role === TeamRole.Member ? null : member.role,
    )
    deps.log(`member ${team} ${member.login} ${row.role} by ${by}`)
    return c.json(row)
  })

  // Removes a member (owners and admins). The member leaves the room at the next join.
  app.post('/teams/:team/members/:login/remove', async c => {
    const team = teamParam(c.req.param('team'))
    const by = await guards.need(c, Permission.MemberWrite, ADMINS_ONLY, team)
    const login = c.req.param('login')
    if (!LOGIN.test(login)) throw new HTTPException(400, { message: 'Name a GitHub login' })
    await deps.db
      .deleteFrom('kiln_team_members')
      .where('team', '=', team)
      .where('login', '=', login)
      .execute()
    await writeTeamRole(deps.grants, team, login, null, {
      actor: { id: by },
      source: 'api',
      reason: `POST /teams/${team}/members/${login}/remove`,
    })
    await tracker().setRole(team, login, null)
    deps.log(`member ${team} ${login} removed by ${by}`)
    return c.body(null, 204)
  })
}
