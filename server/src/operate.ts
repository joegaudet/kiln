// Operate on the Kiln server (Kiln Tracker FR-3, WI-6): the flags of each source, the audit log
// of Benchdog, and the controls of a Benchdog rollout. The server reads each source through
// @kiln/flags, and the answer never holds a token or the URL of a database.
import { clientPayload, type AuditEntry, type ClientPayload, type Flag } from '@benchdog-ts/core'
import {
  FlagSourceKind,
  FlagStatus,
  benchdogSource,
  configuredSources,
  nextStep,
  withBake,
  type FlagEnv,
  type FlagHistory,
  type OperateAnswer,
  type OperateAuditEntry,
  type OperateFlag,
  type OperateSource,
} from '@kiln/flags'
import { CycleEventKind, exposureOf, type FlagState } from '@kiln/tracker'
import type { KilnDatabase } from '@kiln/db'
import { BenchdogError, benchdogAdmin, type BenchdogAdmin } from './benchdog.ts'
import { savedHistories } from './poll.ts'

const DAY = 86_400_000
/** A flag that gives each actor the same value for 30 days is stale (the Operate board). */
const STALE_MS = 30 * DAY
/** The entries of the audit log that Operate shows. */
const AUDIT_SHOWN = 20

export interface OperateDeps {
  db: KilnDatabase
  flagEnv: FlagEnv
  owners: readonly string[]
  fetch: typeof globalThis.fetch
  now: () => number
}

/** The admin API of the Benchdog of the settings, or null when the server has none. */
export function benchdogOf(deps: Pick<OperateDeps, 'flagEnv' | 'fetch'>): BenchdogAdmin | null {
  const { KILN_BENCHDOG_URL: url, KILN_BENCHDOG_TOKEN: token } = deps.flagEnv
  return url && token ? benchdogAdmin({ url, token, fetch: deps.fetch }) : null
}

/** The exposure of a Benchdog flag. The spreads give `Flag` the index signatures of `FlagState`. */
const exposureOfFlag = (flag: Flag) => exposureOf({ ...flag, gates: { ...flag.gates } })

const named = (flag: Flag) => [...(flag.gates?.groups ?? []), ...(flag.gates?.actors ?? [])]

/** The status of a Benchdog flag, from the flag and the events of its audit log. */
function statusOf(
  flag: Flag,
  history: FlagHistory | undefined,
  lastChange: number | undefined,
  now: number,
) {
  const exposure = exposureOfFlag(flag)
  const last = withBake(history?.events ?? [], { now }).at(-1)
  if (
    exposure === 0 &&
    (last?.kind === CycleEventKind.Killed || last?.kind === CycleEventKind.Halted)
  )
    return FlagStatus.Halted
  const status =
    exposure === 0
      ? flag.enabled !== false && named(flag).length > 0
        ? FlagStatus.On
        : FlagStatus.Off
      : exposure < 1
        ? FlagStatus.RollingOut
        : !last || last.kind === CycleEventKind.Completed
          ? FlagStatus.Live
          : FlagStatus.RollingOut
  const same = (exposure === 0 || exposure === 1) && named(flag).length === 0
  // shortcut: the last change comes from the last 500 entries of the audit log. A flag with no
  // entry in them is not marked stale. Read more pages when a log grows past that.
  return same && lastChange !== undefined && now - lastChange >= STALE_MS
    ? FlagStatus.Stale
    : status
}

const exposureOfState = (state: AuditEntry['before']) =>
  state ? exposureOf(state as FlagState) : null

function auditEntry(entry: AuditEntry): OperateAuditEntry {
  return {
    action: entry.action,
    flag: entry.flag ?? null,
    actor: entry.actor.name ?? entry.actor.id,
    reason: entry.reason ?? null,
    at: entry.at,
    before: exposureOfState(entry.before),
    after: exposureOfState(entry.after),
  }
}

/** The flags and the audit log of one environment of Benchdog. */
async function benchdogPart(benchdog: BenchdogAdmin, environment: string, now: number) {
  const [environments, set, entries] = await Promise.all([
    benchdog.environments(),
    benchdog.flags(environment),
    benchdog.audit(environment),
  ])
  const histories = await benchdogSource({ audit: async () => entries, environment }).histories()
  const lastChange = new Map<string, number>()
  for (const entry of entries) {
    if (entry.flag && !lastChange.has(entry.flag)) lastChange.set(entry.flag, Date.parse(entry.at))
  }
  const flags = Object.values(set.flags)
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((flag): OperateFlag => ({
      key: flag.key,
      source: FlagSourceKind.Benchdog.value,
      exposure: exposureOfFlag(flag),
      groups: flag.gates?.groups ?? [],
      status: statusOf(
        flag,
        histories.find(history => history.key === flag.key),
        lastChange.get(flag.key),
        now,
      ).value,
      link: null,
    }))
  return { environments, flags, audit: entries.slice(0, AUDIT_SHOWN).map(auditEntry) }
}

/** The page of a read-only flag at its provider. Only Waffle has one now: the Django admin. */
function linkOf(kind: FlagSourceKind, key: string, env: FlagEnv): string | null {
  if (kind !== FlagSourceKind.Waffle || !env.KILN_WAFFLE_ADMIN_URL) return null
  const model = key.slice(0, key.indexOf(':'))
  return new URL(`waffle/${model}/`, env.KILN_WAFFLE_ADMIN_URL.replace(/\/?$/, '/')).href
}

const readOnlyStatus = (exposure: number) =>
  exposure === 0 ? FlagStatus.Off : exposure === 1 ? FlagStatus.On : FlagStatus.Partial

/** The answer of GET /operate for one environment. */
export async function operateAnswer(deps: OperateDeps, requested?: string): Promise<OperateAnswer> {
  const env = deps.flagEnv
  const environment = requested || env.KILN_FLAGS_ENVIRONMENT
  const benchdog = benchdogOf(deps)
  const kinds = configuredSources(env)
  const saved = await savedHistories(deps.db)
  let part: Awaited<ReturnType<typeof benchdogPart>> | null = null
  let benchdogError: string | null = null
  if (benchdog) {
    try {
      part = await benchdogPart(benchdog, environment, deps.now())
    } catch (error) {
      benchdogError = error instanceof BenchdogError ? error.message : 'Benchdog failed'
    }
  }
  const readOnly: OperateFlag[] = []
  if (environment === env.KILN_FLAGS_ENVIRONMENT) {
    for (const kind of kinds) {
      const flags = saved.get(kind)?.history.toJSON().flags ?? {}
      for (const [key, flag] of Object.entries(flags).sort(([a], [b]) => a.localeCompare(b))) {
        if (flag.exposure === null) continue
        readOnly.push({
          key,
          source: kind.value,
          exposure: flag.exposure,
          groups: [],
          status: readOnlyStatus(flag.exposure).value,
          link: linkOf(kind, key, env),
        })
      }
    }
  }
  const sources = kinds.map((kind): OperateSource => ({
    kind: kind.value,
    connected: kind !== FlagSourceKind.Benchdog || benchdogError === null,
    via:
      kind === FlagSourceKind.Waffle ? (env.KILN_WAFFLE_DATABASE_URL ? 'database' : 'view') : null,
    polledAt: saved.get(kind)?.polledAt.toISOString() ?? null,
    error: kind === FlagSourceKind.Benchdog ? benchdogError : null,
  }))
  return {
    environment,
    environments: part?.environments ?? [environment],
    flags: [...(part?.flags ?? []), ...readOnly],
    audit: part?.audit ?? [],
    sources,
  }
}

/** The controls of a Benchdog rollout in Operate. */
export const CONTROLS = ['step', 'halt', 'restart'] as const
export type Control = (typeof CONTROLS)[number]

export class ControlError extends Error {
  override name = 'ControlError'
  constructor(
    message: string,
    readonly status: 404 | 409 | 502,
  ) {
    super(message)
  }
}

/**
 * Steps a rollout to its next step, halts it with the kill of Benchdog, or starts it again at
 * 5%. Benchdog writes the audit entry with the actor of the token, so the reason names the owner.
 */
export async function runControl(
  deps: OperateDeps,
  environment: string,
  key: string,
  control: Control,
  login: string,
): Promise<void> {
  const benchdog = benchdogOf(deps)
  if (!benchdog) throw new ControlError('The server has no Benchdog', 404)
  try {
    if (control === 'halt')
      return await benchdog.kill(environment, key, `${login} halted ${key} in Kiln`)
    const { flag, etag } = await benchdog.flag(environment, key)
    const percent = control === 'restart' ? 5 : nextStep(Math.round(exposureOfFlag(flag) * 100))
    if (percent === null) throw new ControlError(`The rollout of ${key} is at 100%`, 409)
    const reason =
      control === 'restart'
        ? `${login} started ${key} again at 5% in Kiln`
        : `${login} stepped ${key} to ${percent}% in Kiln`
    const next: Flag = {
      ...flag,
      enabled: true,
      gates: { ...flag.gates, percentageOfActors: percent },
    }
    await benchdog.put(environment, next, etag, reason)
  } catch (error) {
    if (error instanceof BenchdogError)
      throw new ControlError(error.message, error.status === 404 ? 404 : 502)
    throw error
  }
}

/**
 * The flags of Kiln for the app (FR-2): the client payload of Benchdog for the login of the
 * session. The group `owners` is the owners of the settings. With no Benchdog, or when it does
 * not answer, the payload has no flag, so each flag keeps its default.
 */
export async function kilnFlags(deps: OperateDeps, login: string | null): Promise<ClientPayload> {
  const empty = { generatedAt: new Date(deps.now()).toISOString(), flags: {} }
  const benchdog = benchdogOf(deps)
  if (!benchdog) return empty
  try {
    const set = await benchdog.flags(deps.flagEnv.KILN_FLAGS_ENVIRONMENT)
    return clientPayload(set, login ? { actor: { id: login } } : {}, {
      groups: { owners: actor => deps.owners.includes(actor.id) },
      clock: deps.now,
    })
  } catch {
    return empty
  }
}
