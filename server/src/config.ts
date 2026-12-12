// The settings of the Kiln server, as a Till manifest (https://joegaudet.com/till/). The
// database URLs are secrets. `databaseConfig` of @kiln/db reads the KILN_DATABASE_* keys and
// checks each value: the manifest only names them, so a missing key stops the start.
import {
  checkEnv,
  defineManifest,
  int,
  secret,
  server,
  string,
  url,
  type EnvSource,
} from '@till-ts/core'

const optional = { optional: true } as const

export const serverManifest = defineManifest({
  /** The Postgres of the server. With Neon or Supabase, the pooled URL. */
  KILN_DATABASE_URL: secret(string),
  /** The URL of the migrations and of the LISTEN of the Dovetail bus. Kiln finds it for Neon. */
  KILN_DATABASE_DIRECT_URL: secret(string, undefined, optional),
  KILN_DATABASE_TLS: server(string, undefined, optional),
  KILN_DATABASE_CA: server(string, undefined, optional),
  KILN_DATABASE_CA_FILE: server(string, undefined, optional),
  KILN_DATABASE_POOL_MODE: server(string, undefined, optional),
  KILN_DATABASE_POOL_MAX: server(string, undefined, optional),
  KILN_DATABASE_CONNECT_TIMEOUT_MS: server(string, undefined, optional),
  /** The REST API of GitHub, for GET /user. */
  KILN_GITHUB_API_URL: server(url, 'https://api.github.com'),
  /** The origins of the PWA and of the desktop app (`kiln://app`), with commas. */
  KILN_ALLOWED_ORIGINS: server(string),
  /**
   * The GitHub logins of the owners, with commas. Only owners see Operate (FR-3), and the
   * Benchdog group `owners` is these logins.
   */
  KILN_OWNERS: server(string, ''),
  /** Vercel sends it in the `Authorization` header of each cron job (the poll of the flags). */
  CRON_SECRET: secret(string, undefined, optional),
  /**
   * The webhook secret of the Kiln GitHub App. The pull request events move issues (FR-15).
   * With no secret, the server refuses each event.
   */
  KILN_GITHUB_WEBHOOK_SECRET: secret(string, undefined, optional),
  /**
   * The secret of the webhook channel of Benchdog: its audit sink posts each entry to
   * POST /hooks/benchdog (FR-19, FR-20). With no secret, the server refuses each entry.
   */
  KILN_BENCHDOG_WEBHOOK_SECRET: secret(string, undefined, optional),
  /**
   * 32 random bytes in base64. The server seals each Linear API key of a Linear-backed team with
   * it (FR-27). With no key, the server links no team to Linear.
   */
  KILN_LINEAR_TOKEN_KEY: secret(string, undefined, optional),
  /** The signing secret of the Linear webhook. With no secret, the server refuses each event. */
  KILN_LINEAR_WEBHOOK_SECRET: secret(string, undefined, optional),
  /**
   * 32 random bytes in base64. The server seals the signing secret of each webhook out with it
   * (FR-29). With no key, the server makes no webhook.
   */
  KILN_WEBHOOK_KEY: secret(string, undefined, optional),
  /** The GraphQL API of Linear. */
  KILN_LINEAR_API_URL: server(url, 'https://api.linear.app/graphql'),
})

/**
 * The keys of a server of your own only (`src/main.ts`, FR-30). Vercel does not read them. They
 * are not in `serverManifest`, because `databaseConfig` reads that env as text.
 */
export const standaloneManifest = defineManifest({
  PORT: server(int, 3000),
  /** The Docker image listens on each interface. */
  HOST: server(string, '0.0.0.0'),
  /**
   * The token of the admin API of the mounted Benchdog (`/benchdog/api`). With no token, the
   * server mounts no Benchdog.
   */
  KILN_BENCHDOG_ADMIN_TOKEN: secret(string, undefined, optional),
})

/** The port and the host of a server of your own. */
export function readStandaloneEnv(source: EnvSource) {
  return checkEnv(standaloneManifest, source, { where: 'the Kiln server of your own' })
}

export type ServerEnv = ReturnType<typeof readServerEnv>

/** The typed settings, or a `TillMissingKeysError` that names each bad key and no value. */
export function readServerEnv(source: EnvSource) {
  return checkEnv(serverManifest, source, { where: 'the Kiln server' })
}

const commaList = (value: string) =>
  value
    .split(',')
    .map(item => item.trim())
    .filter(Boolean)

export function allowedOrigins(env: ServerEnv): string[] {
  return commaList(env.KILN_ALLOWED_ORIGINS)
}

export function owners(env: ServerEnv): string[] {
  return commaList(env.KILN_OWNERS)
}
