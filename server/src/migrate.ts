// The migrations of the server: the Kysely migrations of @kiln/db, then the tables of the
// Dovetail stores and bus. Run them on a session of their own (the migration URL of the config).
import { migrate, type PgQueryable } from '@dovetail-ts/server/postgres'
import { migrateToLatest, type KilnDatabase } from '@kiln/db'

/** Gives the names of the Kiln migrations that ran. The Dovetail tables use `if not exists`. */
export async function migrateServer(db: KilnDatabase, dovetail: PgQueryable): Promise<string[]> {
  const ran = await migrateToLatest(db)
  await migrate(dovetail)
  return ran
}
