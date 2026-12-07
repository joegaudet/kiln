// LaunchDarkly: Kiln polls the flags of one project and makes the events from the changes
// (`SnapshotHistory`). The audit log has the times of the changes, but not a usable state: the
// list entries have no flag, and the `currentVersion` of an entry has no schema
// (https://launchdarkly.com/docs/api/audit-log/get-audit-log-entry). So the source has no history
// from the start of a flag.
// The flags: GET /api/v2/flags/{projectKey} with `env`, `summary=0`, `limit` and `offset`
// (https://launchdarkly.com/docs/api/feature-flags/get-feature-flags). The fields are those of the
// `FeatureFlags`, `FeatureFlag` and `FeatureFlagConfig` schemas of the OpenAPI spec
// (https://app.launchdarkly.com/api/v2/openapi.json).
import { snapshotSource, type PolledSource } from './polled.ts'
import type { Exposures, SnapshotHistory } from './snapshots.ts'
import { FlagSourceKind } from './source.ts'

interface WeightedVariation {
  variation: number
  /** 0 to 100000: thousandths of a percent ("Percentage rollouts" in the API docs). */
  weight: number
}

/** The part of a `FeatureFlagConfig` that sets the exposure. */
interface FlagConfig {
  on: boolean
  fallthrough?: { variation?: number; rollout?: { variations: WeightedVariation[] } }
  /** Optional in the spec. With none, the flag serves no variation when it is off. */
  offVariation?: number
}

interface FlagsPage {
  items: { key: string; environments?: Record<string, FlagConfig> }[]
  totalCount?: number
}

const FULL_WEIGHT = 100_000
const PAGE_SIZE = 20

/**
 * The share of all users that get the flag: the default rule (`fallthrough`) only. Rules and
 * individual targets name users, segments or groups, so they do not count.
 */
function exposureOf(config: FlagConfig | undefined): number {
  if (!config?.on) return 0
  const { fallthrough, offVariation } = config
  if (fallthrough?.rollout) {
    const on = fallthrough.rollout.variations.filter(v => v.variation !== offVariation)
    return Math.min(1, on.reduce((sum, v) => sum + v.weight, 0) / FULL_WEIGHT)
  }
  return fallthrough?.variation !== undefined && fallthrough.variation !== offVariation ? 1 : 0
}

export interface LaunchDarklyOptions {
  /** An access token of the REST API. LaunchDarkly takes it in `Authorization` with no scheme. */
  token: string
  project: string
  /** The environment that users see. */
  environment?: string
  /** `https://app.launchdarkly.com`, or `https://app.launchdarkly.us` for the federal instance. */
  baseUrl?: string
  fetch?: typeof fetch
}

/** The exposure of each flag of the project in the environment, from all pages of the list. */
export async function launchdarklyExposures(options: LaunchDarklyOptions): Promise<Exposures> {
  const get = options.fetch ?? fetch
  const environment = options.environment ?? 'production'
  const exposures = new Map<string, number>()
  for (let offset = 0; ;) {
    const url = new URL(
      `/api/v2/flags/${encodeURIComponent(options.project)}`,
      options.baseUrl ?? 'https://app.launchdarkly.com',
    )
    url.search = new URLSearchParams({
      env: environment,
      summary: '0',
      limit: String(PAGE_SIZE),
      offset: String(offset),
    }).toString()
    const response = await get(url, {
      headers: { authorization: options.token, accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`LaunchDarkly answered ${response.status}`)
    const page = (await response.json()) as FlagsPage
    for (const flag of page.items) {
      exposures.set(flag.key, exposureOf(flag.environments?.[environment]))
    }
    offset += page.items.length
    if (!page.items.length || offset >= (page.totalCount ?? Infinity)) return exposures
  }
}

export interface LaunchDarklySourceOptions extends LaunchDarklyOptions {
  now?: () => number
  /** The saved state of an earlier run. */
  history?: SnapshotHistory
}

/** The list leaves out archived flags, so an archived or deleted flag gets a Removed event. */
export function launchdarklySource(options: LaunchDarklySourceOptions): PolledSource {
  return snapshotSource({
    kind: FlagSourceKind.LaunchDarkly,
    read: () => launchdarklyExposures(options),
    now: options.now,
    history: options.history,
  })
}
