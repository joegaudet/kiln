// Waffle (django-waffle): the flags, switches and samples of a Django app. Waffle keeps no history,
// so Kiln polls the three tables and makes the events from the changes (`SnapshotHistory`).
// The fields are those of `waffle/models.py` in django-waffle
// (https://github.com/django-waffle/django-waffle/blob/master/waffle/models.py).
import { snapshotSource, type PolledSource } from './polled.ts'
import { FlagSourceKind } from './source.ts'
import type { Exposures } from './snapshots.ts'

/** A row of `waffle_flag`. `percent` is a Django DecimalField, so it can come as a string. */
export interface WaffleFlagRow {
  name: string
  /** Yes: on for all. No: off for all. Null (Unknown): the other fields decide. */
  everyone: boolean | null
  percent: string | number | null
}

export interface WaffleSwitchRow {
  name: string
  active: boolean
}

export interface WaffleSampleRow {
  name: string
  percent: string | number
}

export interface WaffleTables {
  flags: WaffleFlagRow[]
  switches: WaffleSwitchRow[]
  samples: WaffleSampleRow[]
}

const share = (percent: string | number | null) =>
  percent === null ? 0 : Math.min(1, Math.max(0, Number(percent) / 100))

/**
 * The exposure of each flag, switch and sample, keyed `flag:`, `switch:` and `sample:`, because
 * Waffle lets the three have the same name. Testing, staff, superusers, groups and users are
 * named people, so they do not count, as for Benchdog.
 */
export function waffleExposures(tables: WaffleTables): Exposures {
  const exposures = new Map<string, number>()
  for (const flag of tables.flags) {
    exposures.set(
      `flag:${flag.name}`,
      flag.everyone === null ? share(flag.percent) : +flag.everyone,
    )
  }
  for (const item of tables.switches) exposures.set(`switch:${item.name}`, item.active ? 1 : 0)
  for (const sample of tables.samples) exposures.set(`sample:${sample.name}`, share(sample.percent))
  return exposures
}

export interface WafflePostgresOptions {
  /** Runs one SQL query with a read-only role on the database of the Django app. */
  query: (sql: string) => Promise<unknown[]>
  /** The tables of custom models (`WAFFLE_FLAG_MODEL` and the others). */
  tables?: Partial<Record<keyof WaffleTables, string>>
}

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$/

/** Reads the Waffle tables from the database of the Django app. */
export function wafflePostgres(options: WafflePostgresOptions): () => Promise<WaffleTables> {
  const names = {
    flags: 'waffle_flag',
    switches: 'waffle_switch',
    samples: 'waffle_sample',
    ...options.tables,
  }
  for (const name of Object.values(names)) {
    if (!IDENTIFIER.test(name)) throw new Error(`Not a table name: ${name}`)
  }
  return async () => ({
    flags: (await options.query(
      `select name, everyone, percent from ${names.flags}`,
    )) as WaffleFlagRow[],
    switches: (await options.query(
      `select name, active from ${names.switches}`,
    )) as WaffleSwitchRow[],
    samples: (await options.query(
      `select name, percent from ${names.samples}`,
    )) as WaffleSampleRow[],
  })
}

export interface WaffleHttpOptions {
  /** The URL of the Kiln view in the Django app (see the guide page Flag sources). */
  url: string
  token: string
  fetch?: typeof fetch
}

/** Reads the Waffle tables from a small JSON view in the Django app, with a bearer token. */
export function waffleHttp(options: WaffleHttpOptions): () => Promise<WaffleTables> {
  const get = options.fetch ?? fetch
  return async () => {
    const response = await get(options.url, {
      headers: { authorization: `Bearer ${options.token}`, accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`The Waffle view answered ${response.status}`)
    const body = (await response.json()) as Partial<WaffleTables>
    return { flags: body.flags ?? [], switches: body.switches ?? [], samples: body.samples ?? [] }
  }
}

export interface WaffleSourceOptions {
  read: () => Promise<WaffleTables>
  now?: () => number
}

export function waffleSource(options: WaffleSourceOptions): PolledSource {
  return snapshotSource({
    kind: FlagSourceKind.Waffle,
    read: async () => waffleExposures(await options.read()),
    now: options.now,
  })
}
