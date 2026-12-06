// The Kysely database of the Kiln server on a pool of node-postgres (Kiln Tracker PRD DEC-16).
import { Kysely, PostgresDialect, type PostgresPool } from 'kysely'
import pg from 'pg'
import { poolConfig, type DatabaseConfig } from './config.ts'
import type { KilnTables } from './schema.ts'

export type KilnDatabase = Kysely<KilnTables>

export interface DatabaseOptions {
  /** One connection to the migration URL of the config. */
  migrations?: boolean
  /** Gets the errors of idle connections. The default writes them to the console. */
  onError?: (error: Error) => void
}

/**
 * A database on a new pool. Kysely sends each query as an unnamed statement, so a pooler in
 * transaction mode needs no change. The code of Kiln keeps no session state outside a
 * transaction: no SET, no LISTEN and no advisory lock of a session.
 */
export function createDatabase(
  config: DatabaseConfig,
  options: DatabaseOptions = {},
): KilnDatabase {
  const pool = new pg.Pool(poolConfig(config, { migrations: options.migrations }))
  // A server or a pooler can close an idle connection. The pool then emits an error, and Node
  // stops the process when no listener gets it.
  pool.on(
    'error',
    options.onError ??
      (error => console.error(`kiln db: an idle connection failed: ${error.message}`)),
  )
  return databaseOn(pool)
}

/** A database on a pool that the caller gives: the PGlite pool of the tests. */
export function databaseOn(pool: PostgresPool): KilnDatabase {
  return new Kysely<KilnTables>({ dialect: new PostgresDialect({ pool }) })
}
