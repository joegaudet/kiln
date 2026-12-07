// Unleash: the event log of the Admin API keeps each change of a flag from its creation. Kiln
// replays the events of one environment and gets the exposure after each change. So the history
// starts at the creation of the flag (`fromStart`).
// The search: GET /api/admin/search/events (https://docs.getunleash.io/api/search-events).
// The event types and their `data` and `preData`: https://docs.getunleash.io/concepts/events.
// The fields of a strategy: `featureStrategySchema` in the OpenAPI spec of Unleash
// (https://github.com/Unleash/unleash/blob/main/src/lib/openapi/spec/feature-strategy-schema.ts).
//
// shortcut: the replay sees only the events below, so it can drift. An import
// (`feature-import`, `features-imported`) changes strategies with no `feature-strategy-*` event.
// A release plan of Unleash Enterprise does the same. A revived flag (`feature-revived`) gets no
// new step. To correct a drift, compare the last state with the feature endpoint
// GET /api/admin/projects/{projectId}/features/{featureName}.
import { CycleEventKind, type CycleEvent } from '@kiln/tracker'
import { FlagSourceKind, withBake, type FlagHistory, type FlagSource } from './source.ts'

/** A strategy of a flag in one environment (`featureStrategySchema`). */
export interface UnleashStrategy {
  id?: string
  name: string
  disabled?: boolean | null
  parameters?: Record<string, string>
  constraints?: unknown[]
  segments?: number[]
}

/** An event of the log (`eventSchema`). Only the fields that Kiln reads. */
interface UnleashEvent {
  id: number
  type: string
  createdAt: string
  featureName?: string | null
  environment?: string | null
  data?: UnleashStrategy | null
  preData?: UnleashStrategy | null
}

const TYPES = [
  'feature-environment-enabled',
  'feature-environment-disabled',
  'feature-strategy-add',
  'feature-strategy-update',
  'feature-strategy-remove',
  'feature-archived',
  'feature-deleted',
]

/** The share of all users that one strategy turns on. Named users, constraints and segments: 0. */
function shareOf(strategy: UnleashStrategy): number {
  if (strategy.constraints?.length || strategy.segments?.length) return 0
  if (strategy.name === 'default') return 1
  if (strategy.name !== 'flexibleRollout') return 0
  const share = Number(strategy.parameters?.rollout) / 100
  return Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0
}

/**
 * The share of all users that get the flag in one environment, from 0 to 1. An enabled flag with
 * no active strategy is on for all users, as in the SDK
 * (https://github.com/Unleash/unleash-node-sdk/blob/main/src/client.ts, `isEnabled`).
 * The Unleash server sends no disabled strategy to the SDK.
 * shortcut: the share is the largest share of one strategy. Rollouts with different `groupId`
 * values reach more users, so the result is a lower bound for them.
 */
export function unleashExposure(enabled: boolean, strategies: readonly UnleashStrategy[]): number {
  if (!enabled) return 0
  const active = strategies.filter(strategy => !strategy.disabled)
  return active.length ? Math.max(...active.map(shareOf)) : 1
}

export interface UnleashSourceOptions {
  /** The base URL of the Unleash server, for example `https://unleash.example.com`. */
  url: string
  /** An admin token or a personal access token, for the `Authorization` header. */
  token: string
  /** The environment that users see. Unleash names it `production` by default. */
  environment?: string
  /**
   * Only the flags of this project.
   * shortcut: a flag that moved to the project loses the events from before the move.
   */
  project?: string
  fetch?: typeof fetch
  now?: () => number
}

const PAGE = 1000 // The largest `limit` of the search.

/** Reads each page of the search. The page order of Unleash does not matter: Kiln sorts by id. */
async function readEvents(options: UnleashSourceOptions): Promise<UnleashEvent[]> {
  const get = options.fetch ?? fetch
  const events = new Map<number, UnleashEvent>()
  for (let offset = 0; ;) {
    const url = new URL('api/admin/search/events', options.url.replace(/\/?$/, '/'))
    // The operator format `IS_ANY_OF:a,b`: `parseSearchOperatorValue` in
    // https://github.com/Unleash/unleash/blob/main/src/lib/features/feature-search/search-utils.ts
    url.searchParams.set('type', `IS_ANY_OF:${TYPES.join(',')}`)
    if (options.project) url.searchParams.set('project', `IS:${options.project}`)
    url.searchParams.set('offset', String(offset))
    url.searchParams.set('limit', String(PAGE))
    const response = await get(url, {
      headers: { authorization: options.token, accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`Unleash answered ${response.status} to the event search`)
    const page = (await response.json()) as { events: UnleashEvent[]; total: number }
    for (const event of page.events) events.set(event.id, event)
    offset += page.events.length
    if (!page.events.length || offset >= page.total) break
  }
  return [...events.values()].sort((a, b) => a.id - b.id)
}

interface FlagState {
  enabled: boolean
  strategies: Map<string, UnleashStrategy>
  exposure: number
  events: CycleEvent[]
}

/** Applies one event of the environment to the state of the flag. */
function apply(flag: FlagState, event: UnleashEvent): void {
  const strategyKey = (strategy: UnleashStrategy) => strategy.id ?? strategy.name
  if (event.type.startsWith('feature-environment-')) {
    flag.enabled = event.type === 'feature-environment-enabled'
  }
  // An update has the old strategy in `preData` and the new one in `data`.
  if (event.preData && event.type !== 'feature-strategy-add') {
    flag.strategies.delete(strategyKey(event.preData))
  }
  if (event.data && event.type !== 'feature-strategy-remove') {
    flag.strategies.set(strategyKey(event.data), event.data)
  }
}

/** The cycle events of each flag in the environment, from the replay of the log. */
function replay(events: readonly UnleashEvent[], environment: string): Map<string, FlagState> {
  const flags = new Map<string, FlagState>()
  for (const event of events) {
    const key = event.featureName
    if (!key) continue
    const at = Date.parse(event.createdAt)
    if (event.type === 'feature-archived' || event.type === 'feature-deleted') {
      // A flag with no event in the environment gets no history. Archive, then delete: one removal.
      const flag = flags.get(key)
      if (flag && flag.events.at(-1)?.kind !== CycleEventKind.Removed) {
        flag.events.push({ kind: CycleEventKind.Removed, at })
      }
      continue
    }
    if (event.environment !== environment) continue
    const flag: FlagState = flags.get(key) ?? {
      enabled: false,
      strategies: new Map(),
      exposure: 0,
      events: [],
    }
    flags.set(key, flag)
    apply(flag, event)
    const exposure = unleashExposure(flag.enabled, [...flag.strategies.values()])
    if (exposure === flag.exposure) continue
    // A fall to 0 is a kill, as in `SnapshotHistory`.
    const kind = exposure === 0 ? CycleEventKind.Killed : CycleEventKind.Step
    flag.events.push({ kind, at, exposure })
    flag.exposure = exposure
  }
  return flags
}

export function unleashSource(options: UnleashSourceOptions): FlagSource {
  const environment = options.environment ?? 'production'
  const now = options.now ?? Date.now
  return {
    kind: FlagSourceKind.Unleash,
    async histories(): Promise<FlagHistory[]> {
      const flags = replay(await readEvents(options), environment)
      const at = now()
      return [...flags].map(([key, flag]) => ({
        key,
        source: FlagSourceKind.Unleash,
        fromStart: true,
        events: withBake(flag.events, { now: at }),
      }))
    },
  }
}
