// @kiln/db: the Postgres of the Kiln server (Kiln Tracker PRD DEC-16 and WI-34). The config
// for Neon, Supabase or any Postgres, the Kysely database and its migrations, and the key ledger
// of the server (FR-37).
export {
  ConfigProblem,
  DatabaseConfigError,
  DatabaseProvider,
  PoolMode,
  TlsMode,
  databaseConfig,
  poolConfig,
  providerOf,
  type ConfigOptions,
  type DatabaseConfig,
  type DatabaseEnv,
} from './config.ts'
export { createDatabase, databaseOn, type DatabaseOptions, type KilnDatabase } from './database.ts'
export { MIGRATIONS, migrateToLatest, migrator } from './migrations.ts'
export { PostgresKeyLedger } from './key-ledger.ts'
export type * from './schema.ts'
