// The HTTP routes of the Kiln server (Kiln Tracker PRD, "API"): GET /health, POST /session, the
// flags of Kiln (FR-2), Operate (FR-3, WI-6) and the poll of the flag sources (a cron job).
// It logs the method, the path, the status and the time, and never a token or a body.
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { sql } from 'kysely'
import type { KilnDatabase } from '@kiln/db'
import type { FlagEnv } from '@kiln/flags'
import { defineValue, readValue, text } from '@kiln/github'
import { allowedOrigins, owners, type ServerEnv } from './config.ts'
import { githubUser } from './github.ts'
import {
  CONTROLS,
  ControlError,
  kilnFlags,
  operateAnswer,
  runControl,
  type Control,
} from './operate.ts'
import { cronAllowed, pollFlags } from './poll.ts'
import { createSession, findSession } from './sessions.ts'

/** The body of POST /session (Kiln Tracker PRD, "API"). */
const SessionRequestValue = defineValue<{ token: string }>('session-request', { token: text() })

const NO_TOKEN = 'Send { "token": "<the GitHub token of the app>" }'

/** The GitHub token of the body, or a 400. */
function tokenOf(body: unknown): string {
  let token: string
  try {
    token = readValue(SessionRequestValue, body).value.token
  } catch {
    throw new HTTPException(400, { message: NO_TOKEN })
  }
  if (token.trim() === '') throw new HTTPException(400, { message: NO_TOKEN })
  return token
}

export interface ServerDeps {
  db: KilnDatabase
  env: ServerEnv
  /** The settings of the flag sources (`flagManifest` of @kiln/flags). */
  flagEnv: FlagEnv
  /** A read-only query on the database of Waffle, when KILN_WAFFLE_DATABASE_URL is set. */
  waffleQuery?: (sql: string) => Promise<unknown[]>
  fetch: typeof globalThis.fetch
  now: () => number
  log: (line: string) => void
}

export function createApp(deps: ServerDeps): Hono {
  const origins = allowedOrigins(deps.env)
  const app = new Hono()
  const operate = { ...deps, owners: owners(deps.env) }

  /** The GitHub login of the session of the request, or null. */
  const loginOf = async (header: string | undefined): Promise<string | null> => {
    const session = /^Bearer (\S+)$/.exec(header ?? '')?.[1]
    return session ? ((await findSession(deps.db, session, deps.now()))?.id ?? null) : null
  }

  /** The login of an owner, or a 401 with no session and a 403 for another user. */
  const ownerOf = async (header: string | undefined): Promise<string> => {
    const login = await loginOf(header)
    if (login === null) throw new HTTPException(401, { message: 'Sign in first' })
    if (!operate.owners.includes(login)) throw new HTTPException(403, { message: 'Owners only' })
    return login
  }

  app.use(async (c, next) => {
    const started = deps.now()
    await next()
    deps.log(`${c.req.method} ${c.req.path} ${c.res.status} ${Math.max(0, deps.now() - started)}ms`)
  })
  // A browser sends its origin. The desktop main process sends none.
  app.use(async (c, next) => {
    const origin = c.req.header('origin')
    if (origin !== undefined && !origins.includes(origin))
      return c.json({ error: 'This origin may not call the server' }, 403)
    await next()
  })
  app.use(
    cors({
      origin: origins,
      allowMethods: ['GET', 'POST'],
      allowHeaders: ['content-type', 'authorization'],
    }),
  )

  app.get('/health', async c => {
    const { rows } = await sql<{ name: string }>`
      select name from kiln_migration order by name desc limit 1`.execute(deps.db)
    return c.json({ status: 'ok', migration: rows[0]?.name ?? null })
  })

  app.post('/session', async c => {
    const token = tokenOf(await c.req.json().catch(() => null))
    const user = await githubUser(deps.fetch, deps.env.KILN_GITHUB_API_URL, token)
    return c.json(await createSession(deps.db, user, deps.now()))
  })

  app.get('/flags', async c =>
    c.json(await kilnFlags(operate, await loginOf(c.req.header('authorization')))),
  )

  app.get('/operate', async c => {
    await ownerOf(c.req.header('authorization'))
    return c.json(await operateAnswer(operate, c.req.query('env')))
  })

  app.post('/operate/flags/:key/:control', async c => {
    const control = c.req.param('control') as Control
    if (!CONTROLS.includes(control)) return c.json({ error: 'No such control' }, 404)
    const login = await ownerOf(c.req.header('authorization'))
    const environment = c.req.query('env') || deps.flagEnv.KILN_FLAGS_ENVIRONMENT
    try {
      await runControl(operate, environment, c.req.param('key'), control, login)
    } catch (error) {
      if (error instanceof ControlError) return c.json({ error: error.message }, error.status)
      throw error
    }
    return c.json(await operateAnswer(operate, environment))
  })

  app.get('/cron/flags', async c => {
    if (!cronAllowed(c.req.header('authorization'), deps.env.CRON_SECRET))
      return c.json({ error: 'Only the cron job of Vercel may poll' }, 401)
    return c.json(await pollFlags(deps))
  })

  app.notFound(c => c.json({ error: 'No such route' }, 404))
  app.onError((error, c) =>
    error instanceof HTTPException
      ? c.json({ error: error.message }, error.status)
      : c.json({ error: 'The server failed' }, 500),
  )
  return app
}
