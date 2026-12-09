// The team livery of the White label screen (three-pane plan TP-8 and TP-9, ADR-0009). The team is
// `?team=KEY`, or the first team of the user, in the order of GET /teams. GET is for the members
// of the team. PUT is for the owners and the admins of the team, and refuses a bad value with 422.
import type { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { HTTPException } from 'hono/http-exception'
import { sql } from 'kysely'
import { readValue } from '@kiln/github'
import { LIVERY_PATH, LiveryValue, readLivery, type LiveryPart } from '@kiln/stacks'
import type { ServerDeps } from './app.ts'
import { adminOf, memberRole, teamParam, type Guards } from './members.ts'
import { owners } from './config.ts'
import { OPS_TEAM } from './tracker.ts'

const BAD =
  'Send { "name", "accent": "#rrggbb", "paper": "#rrggbb", "accentDark"?, "logo"?, "builtOnKiln"? }'

const isObject = (raw: unknown): raw is Record<string, unknown> =>
  typeof raw === 'object' && raw !== null && !Array.isArray(raw)

/** The livery of a PUT body, or a 422. Each key must read, so Kiln keeps no part of a bad value. */
function liveryOf(body: unknown): { livery: LiveryPart; builtOnKiln: boolean } {
  if (!isObject(body)) throw new HTTPException(422, { message: BAD })
  const { builtOnKiln = true, ...raw } = body
  if (typeof builtOnKiln !== 'boolean') throw new HTTPException(422, { message: BAD })
  try {
    readValue(LiveryValue, raw)
  } catch {
    throw new HTTPException(422, { message: BAD })
  }
  // readLivery also drops a logo that is not a safe SVG or a small PNG.
  const livery = readLivery(raw)
  const given = Object.keys(raw).filter(key => raw[key] !== undefined)
  const complete = ['name', 'accent', 'paper'].every(key => key in livery)
  if (!complete || given.some(key => !(key in livery)))
    throw new HTTPException(422, { message: BAD })
  return { livery, builtOnKiln }
}

export function liveryRoutes(app: Hono, deps: ServerDeps, guards: Guards): void {
  /** The team of the request: `?team`, else the first team of the user. */
  const teamOf = async (login: string, asked: string | undefined): Promise<string> => {
    if (asked !== undefined) {
      const team = teamParam(asked)
      if (owners(deps.env).includes(login) || (await memberRole(deps.db, team, login)) !== null)
        return team
      throw new HTTPException(403, { message: 'You are not in this team' })
    }
    const first = await deps.db
      .selectFrom('kiln_team_members')
      .select('team')
      .where('login', '=', login)
      .orderBy(sql`team = ${OPS_TEAM}`)
      .orderBy('team')
      .executeTakeFirst()
    if (!first) throw new HTTPException(403, { message: 'You are not in this team' })
    return first.team
  }

  app.get(LIVERY_PATH, async c => {
    const login = await guards.loginOf(c.req.header('authorization'))
    if (login === null) throw new HTTPException(401, { message: 'Sign in first' })
    const team = await teamOf(login, c.req.query('team'))
    const row = await deps.db
      .selectFrom('kiln_team_liveries')
      .select(['livery', 'built_on_kiln'])
      .where('team', '=', team)
      .executeTakeFirst()
    if (!row) return c.json({ error: 'The team has no livery' }, 404)
    return c.json({ ...readLivery(JSON.parse(row.livery)), builtOnKiln: row.built_on_kiln })
  })

  // A logo is 100 KB or less (MAX_LOGO of @kiln/stacks), so a larger body is not a livery.
  const limit = bodyLimit({
    maxSize: 150 * 1024,
    onError: c => c.json({ error: 'A livery is 150 KB or less' }, 413),
  })
  app.put(LIVERY_PATH, limit, async c => {
    const login = await guards.loginOf(c.req.header('authorization'))
    if (login === null) throw new HTTPException(401, { message: 'Sign in first' })
    const team = await teamOf(login, c.req.query('team'))
    await adminOf(deps, guards, c.req.header('authorization'), team)
    const { livery, builtOnKiln } = liveryOf(await c.req.json().catch(() => null))
    const row = {
      team,
      livery: JSON.stringify(livery),
      built_on_kiln: builtOnKiln,
      updated_by: login,
      updated_at: new Date(deps.now()),
    }
    await deps.db
      .insertInto('kiln_team_liveries')
      .values(row)
      .onConflict(conflict =>
        conflict.column('team').doUpdateSet({
          livery: row.livery,
          built_on_kiln: row.built_on_kiln,
          updated_by: row.updated_by,
          updated_at: row.updated_at,
        }),
      )
      .execute()
    deps.log(`livery ${team} by ${login}`)
    return c.json({ ...livery, builtOnKiln })
  })
}
