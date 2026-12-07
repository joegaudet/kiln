// The migrations of the Kiln server, as a static list: the build needs no folder of files. Kysely
// runs them in name order. Run them with the migration URL of the config: the Migrator of Kysely
// takes an advisory lock of the session, and a pooler in transaction mode cannot keep it.
import { sql, type Kysely } from 'kysely'
import { Migrator, type Migration } from 'kysely/migration'

export const MIGRATIONS: Readonly<Record<string, Migration>> = {
  /** The key ledger of FR-37: teams, prefixes, numbers, the issues and the old keys of imports. */
  '2026-12-06-01-key-ledger': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('key_workspaces')
        .addColumn('workspace', 'text', column => column.primaryKey())
        .execute()
      await db.schema
        .createTable('key_teams')
        .addColumn('workspace', 'text', column => column.notNull())
        .addColumn('team', 'text', column => column.notNull())
        .addColumn('prefix', 'text', column => column.notNull())
        .addColumn('next', 'integer', column =>
          column
            .notNull()
            .defaultTo(1)
            .check(sql`next >= 1`),
        )
        .addPrimaryKeyConstraint('key_teams_pk', ['workspace', 'team'])
        .execute()
      await db.schema
        .createTable('key_prefixes')
        .addColumn('workspace', 'text', column => column.notNull())
        .addColumn('prefix', 'text', column => column.notNull())
        .addColumn('team', 'text', column => column.notNull())
        .addPrimaryKeyConstraint('key_prefixes_pk', ['workspace', 'prefix'])
        .addForeignKeyConstraint('key_prefixes_team_fk', ['workspace', 'team'], 'key_teams', [
          'workspace',
          'team',
        ])
        .execute()
      await db.schema
        .createTable('key_numbers')
        .addColumn('workspace', 'text', column => column.notNull())
        .addColumn('team', 'text', column => column.notNull())
        .addColumn('number', 'integer', column => column.notNull().check(sql`number >= 1`))
        .addColumn('issue', 'text', column => column.notNull())
        .addPrimaryKeyConstraint('key_numbers_pk', ['workspace', 'team', 'number'])
        .addUniqueConstraint('key_numbers_issue_unique', ['workspace', 'team', 'issue'])
        .addForeignKeyConstraint('key_numbers_team_fk', ['workspace', 'team'], 'key_teams', [
          'workspace',
          'team',
        ])
        .execute()
      await db.schema
        .createTable('key_issues')
        .addColumn('workspace', 'text', column => column.notNull())
        .addColumn('issue', 'text', column => column.notNull())
        .addColumn('team', 'text', column => column.notNull())
        .addColumn('number', 'integer', column => column.notNull())
        .addPrimaryKeyConstraint('key_issues_pk', ['workspace', 'issue'])
        .addForeignKeyConstraint(
          'key_issues_number_fk',
          ['workspace', 'team', 'number'],
          'key_numbers',
          ['workspace', 'team', 'number'],
        )
        .execute()
      await db.schema
        .createTable('key_aliases')
        .addColumn('workspace', 'text', column => column.notNull())
        .addColumn('alias', 'text', column => column.notNull())
        .addColumn('issue', 'text', column => column.notNull())
        .addColumn('prefix', 'text')
        .addPrimaryKeyConstraint('key_aliases_pk', ['workspace', 'alias'])
        .addForeignKeyConstraint('key_aliases_issue_fk', ['workspace', 'issue'], 'key_issues', [
          'workspace',
          'issue',
        ])
        .execute()
      await db.schema
        .createIndex('key_aliases_prefix')
        .on('key_aliases')
        .columns(['workspace', 'prefix'])
        .execute()
    },
    async down(db: Kysely<unknown>) {
      for (const table of [
        'key_aliases',
        'key_issues',
        'key_numbers',
        'key_prefixes',
        'key_teams',
        'key_workspaces',
      ])
        await db.schema.dropTable(table).execute()
    },
  },
  /**
   * The sessions of POST /session (FR-1) and the members of each team (the rooms of WI-4). A
   * session keeps the SHA-256 of its token, never the token, and never the GitHub token.
   */
  '2026-12-06-02-sessions': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('kiln_sessions')
        .addColumn('digest', 'text', column => column.primaryKey())
        .addColumn('login', 'text', column => column.notNull())
        .addColumn('node_id', 'text', column => column.notNull())
        .addColumn('expires_at', 'timestamptz', column => column.notNull())
        .execute()
      await db.schema
        .createIndex('kiln_sessions_expires')
        .on('kiln_sessions')
        .column('expires_at')
        .execute()
      await db.schema
        .createTable('kiln_team_members')
        .addColumn('team', 'text', column => column.notNull())
        .addColumn('login', 'text', column => column.notNull())
        .addPrimaryKeyConstraint('kiln_team_members_pk', ['team', 'login'])
        .execute()
    },
    async down(db: Kysely<unknown>) {
      await db.schema.dropTable('kiln_team_members').execute()
      await db.schema.dropTable('kiln_sessions').execute()
    },
  },
  /**
   * The saved state of each polled flag source (Kiln Tracker WI-6): the `SnapshotHistory` of
   * `@kiln/flags` as JSON, and the time of the last poll. Waffle keeps no history of its own.
   */
  '2026-12-07-01-flag-snapshots': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('kiln_flag_snapshots')
        .addColumn('source', 'text', column => column.primaryKey())
        .addColumn('history', 'jsonb', column => column.notNull())
        .addColumn('polled_at', 'timestamptz', column => column.notNull())
        .execute()
    },
    async down(db: Kysely<unknown>) {
      await db.schema.dropTable('kiln_flag_snapshots').execute()
    },
  },
}

/** The Migrator of Kysely on the list, with tables of its own: Benchdog can share the database. */
export function migrator<DB>(db: Kysely<DB>): Migrator {
  return new Migrator({
    db,
    provider: { getMigrations: async () => ({ ...MIGRATIONS }) },
    migrationTableName: 'kiln_migration',
    migrationLockTableName: 'kiln_migration_lock',
  })
}

/** Runs each migration that has not run. Gives the names of the migrations that ran. */
export async function migrateToLatest<DB>(db: Kysely<DB>): Promise<string[]> {
  const { error, results = [] } = await migrator(db).migrateToLatest()
  if (error) throw error
  return results.filter(result => result.status === 'Success').map(result => result.migrationName)
}
