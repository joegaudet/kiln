// The HTTP routes of the Kiln server (Kiln Tracker PRD, "API"): GET /health and POST /session.
// It logs the method, the path, the status and the time, and never a token or a body.
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { sql } from 'kysely'
import type { KilnDatabase } from '@kiln/db'
import { defineValue, readValue, text } from '@kiln/github'
import { allowedOrigins, type ServerEnv } from './config.ts'
import { githubUser } from './github.ts'
import { createSession } from './sessions.ts'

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
  fetch: typeof globalThis.fetch
  now: () => number
  log: (line: string) => void
}

export function createApp(deps: ServerDeps): Hono {
  const origins = allowedOrigins(deps.env)
  const app = new Hono()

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
  app.use(cors({ origin: origins, allowMethods: ['GET', 'POST'], allowHeaders: ['content-type'] }))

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

  app.notFound(c => c.json({ error: 'No such route' }, 404))
  app.onError((error, c) =>
    error instanceof HTTPException
      ? c.json({ error: error.message }, error.status)
      : c.json({ error: 'The server failed' }, 500),
  )
  return app
}
