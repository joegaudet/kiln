// The settings of the Kiln server, as a Till manifest (https://joegaudet.com/till/). The
// database URLs are secrets. `databaseConfig` of @kiln/db reads the KILN_DATABASE_* keys and
// checks each value: the manifest only names them, so a missing key stops the start.
import {
  checkEnv,
  defineManifest,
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
})

export type ServerEnv = ReturnType<typeof readServerEnv>

/** The typed settings, or a `TillMissingKeysError` that names each bad key and no value. */
export function readServerEnv(source: EnvSource) {
  return checkEnv(serverManifest, source, { where: 'the Kiln server' })
}

export function allowedOrigins(env: ServerEnv): string[] {
  return env.KILN_ALLOWED_ORIGINS.split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
}
