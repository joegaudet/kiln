// The HTTP routes of the Kiln server (Kiln Tracker PRD, "API"): GET /health and POST /session.
// It logs the method, the path, the status and the time, and never a token or a body.
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { sql } from 'kysely'
import type { KilnDatabase } from '@kiln/db'
import { allowedOrigins, type ServerEnv } from './config.ts'
import { githubUser } from './github.ts'
import { createSession } from './sessions.ts'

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
    const body: unknown = await c.req.json().catch(() => null)
    const token = (body as { token?: unknown } | null)?.token
    if (typeof token !== 'string' || token.trim() === '')
      throw new HTTPException(400, { message: 'Send { "token": "<the GitHub token of the app>" }' })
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
