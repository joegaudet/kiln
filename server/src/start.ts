// The start of the server on a Vercel instance. It runs once for each instance: it reads the
// settings, runs the migrations on a session of their own, and makes the pool, the routes and
// the rooms. Spike FW-1 checks this on a real Vercel account with Neon.
import { pgListener } from '@dovetail-ts/server/postgres'
import type { DovetailServer } from '@dovetail-ts/server'
import type { Hono } from 'hono'
import pg from 'pg'
import { databaseConfig, databaseOn, poolConfig } from '@kiln/db'
import { createApp } from './app.ts'
import { readServerEnv } from './config.ts'
import { migrateServer } from './migrate.ts'
import { createRooms } from './rooms.ts'
import type { KilnUser } from './sessions.ts'

export interface KilnServer {
  app: Hono
  rooms: DovetailServer<KilnUser>
}

let started: Promise<KilnServer> | undefined

/** The server of this instance. The first call starts it. */
export function startServer(source: Record<string, string | undefined> = process.env) {
  return (started ??= boot(source))
}

async function boot(source: Record<string, string | undefined>): Promise<KilnServer> {
  const env = readServerEnv(source)
  const config = databaseConfig(env)
  // The migrations and the LISTEN need a session: the direct URL, never a pooler in
  // transaction mode (ADR 0028, and DEC-16 of the tracker PRD).
  const direct = poolConfig(config, { migrations: true })
  const migrations = new pg.Pool(direct)
  try {
    await migrateServer(databaseOn(migrations), migrations)
  } finally {
    await migrations.end()
  }
  const pool = new pg.Pool(poolConfig(config))
  pool.on('error', error =>
    console.error(`kiln server: an idle connection failed: ${error.message}`),
  )
  const db = databaseOn(pool)
  const now = () => Date.now()
  const listener = pgListener(async () => {
    const client = new pg.Client(direct)
    await client.connect()
    return client
  })
  return {
    app: createApp({
      db,
      env,
      fetch: (input, init) => globalThis.fetch(input, init),
      now,
      log: line => console.log(line),
    }),
    rooms: await createRooms({ db, stores: pool, listener, now }),
  }
}
