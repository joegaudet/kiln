// The migration check of the gate (Kiln Tracker WI-4): the step `migrations` runs this file
// before the build. Each migration of the server runs on an empty PGlite, runs once, and goes
// down and up again. The Dovetail tables come from `migrate` of `@dovetail-ts/server/postgres`.
import type { PGlite } from '@electric-sql/pglite'
import { PostgresDocPersistence } from '@dovetail-ts/server/postgres'
import { sql } from 'kysely'
import { NO_MIGRATIONS } from 'kysely/migration'
import { beforeEach, describe, expect, it } from 'vitest'
import { MIGRATIONS, migrator, type KilnDatabase } from '@kiln/db'
import { benchdogMigrator, migrateBenchdog, migrateServer } from '../src/migrate.ts'
import { emptyDatabase } from './support.ts'

async function tables(db: KilnDatabase) {
  const { rows } = await sql<{ name: string }>`
    select table_name as name from information_schema.tables
    where table_schema = 'public' order by table_name`.execute(db)
  return rows.map(row => row.name)
}

describe('the migrations of the server', () => {
  let pglite: PGlite
  let db: KilnDatabase
  beforeEach(async () => {
    ;({ db, pglite } = await emptyDatabase())
  }, 30_000)

  it('run each migration on an empty database, then none on the second start', async () => {
    expect(await migrateServer(db, pglite)).toEqual(Object.keys(MIGRATIONS))
    expect(await migrateServer(db, pglite)).toEqual([])
    expect(await tables(db)).toEqual([
      'dovetail_bus',
      'dovetail_doc_updates',
      'dovetail_docs',
      'dovetail_notifications',
      'key_aliases',
      'key_issues',
      'key_numbers',
      'key_prefixes',
      'key_teams',
      'key_workspaces',
      'kiln_agent_tokens',
      'kiln_flag_snapshots',
      'kiln_linear_links',
      'kiln_migration',
      'kiln_migration_lock',
      'kiln_sessions',
      'kiln_team_members',
      'kiln_webhook_deliveries',
      'kiln_webhooks',
      'tracker_issue_search',
      'tracker_issues',
      'tracker_relations',
      'tracker_state_changes',
      'tracker_teams',
    ])
  })

  it('go down to no migration, and up again', async () => {
    await migrateServer(db, pglite)
    const { error } = await migrator(db).migrateTo(NO_MIGRATIONS)
    expect(error).toBeUndefined()
    expect(
      (await tables(db)).filter(name => name.startsWith('key_') || name.startsWith('kiln_s')),
    ).toEqual([])
    expect(await tables(db)).not.toContain('kiln_team_members')
    expect(await tables(db)).not.toContain('kiln_flag_snapshots')
    expect(await tables(db)).not.toContain('kiln_linear_links')
    expect(await tables(db)).not.toContain('kiln_agent_tokens')
    expect((await tables(db)).filter(name => name.startsWith('tracker_'))).toEqual([])
    expect(await migrateServer(db, pglite)).toEqual(Object.keys(MIGRATIONS))
  })

  it('give the Dovetail stores their tables', async () => {
    await migrateServer(db, pglite)
    const docs = new PostgresDocPersistence(pglite)
    await docs.append('team:KLN', 'issues', 'AAE=')
    expect(await docs.load('team:KLN', 'issues')).toEqual(['AAE='])
  })

  it('give the mounted Benchdog its tables, with a migration table of its own', async () => {
    await migrateServer(db, pglite)
    const kiln = await tables(db)
    expect(await migrateBenchdog(db)).toEqual([
      '2026_12_06_benchdog_tables',
      '2026_12_07_benchdog_metrics',
    ])
    expect(await migrateBenchdog(db)).toEqual([])
    expect((await tables(db)).filter(name => !kiln.includes(name))).toEqual([
      'benchdog_audit_entries',
      'benchdog_flags',
      'benchdog_guards',
      'benchdog_metrics',
      'benchdog_migration',
      'benchdog_migration_lock',
      'benchdog_segments',
    ])
    // Down and up again, and the Kiln tables stay.
    expect((await benchdogMigrator(db).migrateTo(NO_MIGRATIONS)).error).toBeUndefined()
    expect(
      (await tables(db)).filter(
        name => name.startsWith('benchdog_') && !name.includes('migration'),
      ),
    ).toEqual([])
    expect((await tables(db)).filter(name => !name.startsWith('benchdog_'))).toEqual(kiln)
    expect(await migrateBenchdog(db)).toHaveLength(2)
  })
})
