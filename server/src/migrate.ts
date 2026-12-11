// The migrations of the server: the Kysely migrations of @kiln/db, then the tables of the
// Dovetail stores and bus. The mounted Benchdog has its own migrations: the tables of
// @benchdog-ts/kysely, with a migration table of their own. Run them on a session of their own
// (the migration URL of the config).
import { migrate, type PgQueryable } from '@dovetail-ts/server/postgres'
import { benchdogMigrations, metricMigrations } from '@benchdog-ts/kysely'
import type { Kysely } from 'kysely'
import { Migrator } from 'kysely/migration'
import { migrateToLatest, type KilnDatabase } from '@kiln/db'

/** Gives the names of the Kiln migrations that ran. The Dovetail tables use `if not exists`. */
export async function migrateServer(db: KilnDatabase, dovetail: PgQueryable): Promise<string[]> {
  const ran = await migrateToLatest(db)
  await migrate(dovetail)
  return ran
}

/**
 * The Migrator of the mounted Benchdog: the flag tables and the metric tables of
 * @benchdog-ts/kysely. Its migration tables are not the tables of Kiln, so each list runs alone.
 */
export function benchdogMigrator<DB>(db: Kysely<DB>): Migrator {
  return new Migrator({
    db,
    provider: { getMigrations: async () => ({ ...benchdogMigrations, ...metricMigrations }) },
    migrationTableName: 'benchdog_migration',
    migrationLockTableName: 'benchdog_migration_lock',
  })
}

/** Runs each Benchdog migration that has not run. Gives the names of the migrations that ran. */
export async function migrateBenchdog<DB>(db: Kysely<DB>): Promise<string[]> {
  const { error, results = [] } = await benchdogMigrator(db).migrateToLatest()
  if (error) throw error
  return results.filter(result => result.status === 'Success').map(result => result.migrationName)
}
