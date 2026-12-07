// Vercel Flags: the REST API keeps each version of a flag, with the full config of each
// environment. So Kiln reads the history from the start, and needs no poll.
// - List flags: GET /v1/projects/{project}/feature-flags/flags
//   (https://vercel.com/docs/rest-api/feature-flags/list-flags-1)
// - List flag versions: GET /v1/projects/{project}/feature-flags/flags/{flag}/versions
//   (https://vercel.com/docs/rest-api/feature-flags/list-flag-versions)
// The shapes are those of the OpenAPI document (https://openapi.vercel.sh/) and of the types of
// the Vercel CLI (https://github.com/vercel/vercel/blob/main/packages/cli/src/util/flags/types.ts).
import { CycleEventKind, type CycleEvent } from '@kiln/tracker'
import { FlagSourceKind, withBake, type FlagHistory, type FlagSource } from './source.ts'

interface VariantOutcome {
  type: 'variant'
  variantId: string
}

interface SplitOutcome {
  type: 'split'
  /** Relative weights: the CLI says Vercel normalizes them to percentages. */
  weights: Record<string, number>
}

/**
 * A progressive rollout: from `startTimestamp`, each slot serves `promille` of the traffic to
 * `rollToVariantId` for `durationMs`. Then `finalPromille` (default 100%) stays. A promille here
 * is 1/1000 of a percent, so 100% is 100_000 (the CLI, `packages/cli/src/commands/flags/rollout.ts`).
 */
interface RolloutOutcome {
  type: 'rollout'
  startTimestamp: number
  rollFromVariantId: string
  rollToVariantId: string
  finalPromille?: number
  slots: { durationMs: number; promille: number }[]
}

/** The CLI also knows an experiment outcome. It is not in the OpenAPI document. */
type Outcome = VariantOutcome | SplitOutcome | RolloutOutcome | { type: 'experiment' }

export interface VercelEnvironment {
  active: boolean
  /** When active, the environment uses the config of another environment. */
  reuse?: { active: boolean; environment: string } | undefined
  /** The variant that the environment serves while it is not active. */
  pausedOutcome?: VariantOutcome | undefined
  fallthrough: Outcome
  rules: { id: string; conditions: unknown[]; outcome: Outcome }[]
  /** Named users: they do not count. */
  targets?: unknown
}

/** The `data` of a flag version, and the fields of a flag that Kiln reads. */
export interface VercelFlagData {
  state?: 'active' | 'archived'
  variants: { id: string; value: unknown }[]
  environments: Record<string, VercelEnvironment>
}

interface VercelFlag extends VercelFlagData {
  id: string
  slug: string
}

interface VercelVersion {
  createdAt: number
  data: VercelFlagData
}

/** A page of a list of the API. */
interface Paged {
  pagination?: { next?: string | null; cursor?: string | null; hasNext?: boolean }
}

const PERCENT_100 = 100_000

/** The off variant: the false variant of a boolean flag, else the variant served while paused. */
function offVariant(flag: VercelFlagData, config: VercelEnvironment): string | undefined {
  return (
    flag.variants.find(variant => variant.value === false)?.id ?? config.pausedOutcome?.variantId
  )
}

/** The share of the rollout at the time `at`, from 0 to 1. */
function rolloutShare(outcome: RolloutOutcome, at: number): number {
  if (at < outcome.startTimestamp) return 0
  let end = outcome.startTimestamp
  for (const slot of outcome.slots) {
    end += slot.durationMs
    if (at < end) return slot.promille / PERCENT_100
  }
  return (outcome.finalPromille ?? PERCENT_100) / PERCENT_100
}

function outcomeExposure(outcome: Outcome, off: string | undefined, at: number): number {
  const on = (variant: string) => (variant === off ? 0 : 1)
  switch (outcome.type) {
    case 'variant':
      return on(outcome.variantId)
    case 'split': {
      const weights = Object.entries(outcome.weights)
      const total = weights.reduce((sum, [, weight]) => sum + weight, 0)
      const share = weights.reduce((sum, [variant, weight]) => sum + on(variant) * weight, 0)
      return total > 0 ? share / total : 0
    }
    case 'rollout': {
      const share = rolloutShare(outcome, at)
      return share * on(outcome.rollToVariantId) + (1 - share) * on(outcome.rollFromVariantId)
    }
    default:
      // shortcut: an experiment counts as 0. Read the weights of `flag.experiment` when a team
      // uses experiments.
      return 0
  }
}

function configOf(flag: VercelFlagData, environment: string): VercelEnvironment | undefined {
  const config = flag.environments[environment]
  return config?.reuse?.active ? flag.environments[config.reuse.environment] : config
}

/** The outcome for all users: the first rule with no condition, else the fallthrough. */
const servedOutcome = (config: VercelEnvironment) =>
  config.rules.find(rule => rule.conditions.length === 0)?.outcome ?? config.fallthrough

/**
 * The share of all users in the environment that get the feature at the time `at`, from 0 to 1.
 * A flag that is off gives 0. Rules with conditions (segments, named users) and the targets do
 * not count. A rule with no condition is for all users, so the first one decides.
 */
export function vercelExposure(flag: VercelFlagData, environment: string, at: number): number {
  const config = configOf(flag, environment)
  if (!config?.active) return 0
  const outcome = servedOutcome(config)
  return Math.min(1, Math.max(0, outcomeExposure(outcome, offVariant(flag, config), at)))
}

/** The times in [from, to) when the exposure of the config can change with no new version. */
function stageStarts(
  flag: VercelFlagData,
  environment: string,
  from: number,
  to: number,
): number[] {
  const config = configOf(flag, environment)
  const outcome = config && servedOutcome(config)
  if (outcome?.type !== 'rollout') return []
  const starts = [outcome.startTimestamp]
  for (const slot of outcome.slots) starts.push(starts.at(-1)! + slot.durationMs)
  return starts.filter(at => at > from && at < to)
}

/** The events of one flag from its versions: steps, kills, and a removal for an archive. */
export function vercelEvents(
  versions: readonly VercelVersion[],
  environment: string,
  now: number,
): CycleEvent[] {
  const sorted = versions.filter(v => v.createdAt <= now).sort((a, b) => a.createdAt - b.createdAt)
  const events: CycleEvent[] = []
  let exposure = 0
  let removed = false
  sorted.forEach((version, index) => {
    if (version.data.state === 'archived') {
      if (!removed) events.push({ kind: CycleEventKind.Removed, at: version.createdAt })
      removed = true
      exposure = 0
      return
    }
    removed = false
    const end = sorted[index + 1]?.createdAt ?? now
    const times = [
      version.createdAt,
      ...stageStarts(version.data, environment, version.createdAt, end),
    ]
    for (const at of times) {
      const after = vercelExposure(version.data, environment, at)
      if (after === exposure) continue
      events.push(
        after === 0
          ? { kind: CycleEventKind.Killed, at, exposure: 0 }
          : { kind: CycleEventKind.Step, at, exposure: after },
      )
      exposure = after
    }
  })
  return events
}

export interface VercelFlagsSourceOptions {
  /** The base URL of the REST API. Default: `https://api.vercel.com`. */
  baseUrl?: string
  /** A Vercel access token that can read the project. */
  token: string
  /** The ID or the name of the project. */
  project: string
  /** The team of the project. A project of a team needs it. */
  teamId?: string
  /** The environment that users see. Default: `production`. */
  environment?: string
  fetch?: typeof fetch
  now?: () => number
}

export function vercelFlagsSource(options: VercelFlagsSourceOptions): FlagSource {
  const get = options.fetch ?? fetch
  const environment = options.environment ?? 'production'
  const now = options.now ?? Date.now
  const flagsPath = `/v1/projects/${encodeURIComponent(options.project)}/feature-flags/flags`

  async function read<T>(path: string, query: Record<string, string>): Promise<T> {
    const url = new URL(path, options.baseUrl ?? 'https://api.vercel.com')
    for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value)
    if (options.teamId) url.searchParams.set('teamId', options.teamId)
    const response = await get(url, {
      headers: { authorization: `Bearer ${options.token}`, accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`The Vercel API answered ${response.status} for ${path}`)
    return (await response.json()) as T
  }

  /**
   * Each page of a list. The cursor is `pagination.next`, or `pagination.cursor` when
   * `pagination.hasNext` is true, as the CLI reads it
   * (https://github.com/vercel/vercel/blob/main/packages/cli/src/util/flags/get-flags.ts).
   */
  async function pages<P extends Paged>(path: string, query: Record<string, string>) {
    const all: P[] = []
    let cursor: string | null | undefined
    do {
      const page = await read<P>(path, cursor ? { ...query, cursor } : query)
      all.push(page)
      cursor = page.pagination?.next ?? (page.pagination?.hasNext ? page.pagination.cursor : null)
    } while (cursor)
    return all
  }

  return {
    kind: FlagSourceKind.VercelFlags,
    async histories(): Promise<FlagHistory[]> {
      const at = now()
      // The list gives only active flags by default. An archived flag gives its removal.
      // shortcut: a deleted flag is not in either list, so it gives no Removed event. Read the
      // audit log of the team when Kiln needs the removal of a deleted flag.
      const flags: VercelFlag[] = []
      for (const state of ['active', 'archived']) {
        const list = await pages<Paged & { data: VercelFlag[] }>(flagsPath, { state })
        flags.push(...list.flatMap(page => page.data))
      }
      const histories: FlagHistory[] = []
      for (const flag of flags) {
        // No `environment` query: an archive can change no environment. Kiln reads production.
        const versions = (
          await pages<Paged & { versions: VercelVersion[] }>(
            `${flagsPath}/${encodeURIComponent(flag.id)}/versions`,
            { limit: '100' },
          )
        ).flatMap(page => page.versions)
        histories.push({
          key: flag.slug,
          source: FlagSourceKind.VercelFlags,
          fromStart: true,
          events: withBake(vercelEvents(versions, environment, at), { now: at }),
        })
      }
      return histories
    },
  }
}
