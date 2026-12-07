// GrowthBook: the features of the REST API. Kiln polls GET /api/v1/features and makes the events
// from the changes (`SnapshotHistory`). GrowthBook has revisions and an audit log, but a revision
// keeps the enabled state of an environment only with kill-switch gating, and the spec does not
// give the shape of the `details` of an audit entry. So the source has no history of its own.
// The fields are those of the OpenAPI spec of GrowthBook (FeatureV1, FeatureEnvironmentV1,
// FeatureForceRule, FeatureRolloutRule, FeatureExperimentRule and PaginationFields):
// https://github.com/growthbook/growthbook/blob/d5221699606693b6607c8e49f32b9c09d845473e/packages/back-end/generated/spec.yaml
// https://docs.growthbook.io/api#tag/features/operation/listFeatures
import { snapshotSource, type PolledSource } from './polled.ts'
import { FlagSourceKind } from './source.ts'
import type { Exposures } from './snapshots.ts'

interface RuleBase {
  id: string
  enabled: boolean
  /** A JSON targeting condition. Empty for all users. */
  condition?: string
  savedGroupTargeting?: unknown[]
  prerequisites?: unknown[]
}

export type GrowthBookRule = RuleBase &
  (
    | { type: 'force'; value: string }
    | { type: 'rollout'; value: string; coverage: number }
    | { type: 'experiment'; coverage?: number; value?: { value: string; weight: number }[] }
    | { type: 'experiment-ref' | 'contextual-bandit-ref' | 'safe-rollout' }
  )

export interface GrowthBookEnvironment {
  enabled: boolean
  defaultValue: string
  rules: GrowthBookRule[]
}

/** The fields of a FeatureV1 that set the exposure. */
export interface GrowthBookFeature {
  id: string
  archived: boolean
  valueType: string
  defaultValue: string
  environments: Record<string, GrowthBookEnvironment | undefined>
}

/** A rule for a condition, a saved group or a prerequisite is for named users. */
const targeted = (rule: RuleBase) =>
  (!!rule.condition && rule.condition !== '{}') ||
  !!rule.savedGroupTargeting?.length ||
  !!rule.prerequisites?.length

/** The share of the users that a rule catches, and the share of those that get a value on. */
function catchOf(rule: GrowthBookRule, on: (value: string) => boolean): [number, number] {
  if (rule.type === 'force') return [1, +on(rule.value)]
  if (rule.type === 'rollout') return [rule.coverage, +on(rule.value)]
  if (rule.type === 'experiment') {
    const variations = rule.value ?? []
    const total = variations.reduce((sum, v) => sum + v.weight, 0)
    const share = variations.filter(v => on(v.value)).reduce((sum, v) => sum + v.weight, 0)
    return [rule.coverage ?? 1, total ? share / total : 0]
  }
  // shortcut: a rule that links an experiment, a bandit or a safe rollout does not count. Read
  // the linked object when a team uses them for rollouts.
  return [0, 0]
}

/** The share of all users that get the feature in one environment, from 0 to 1. */
function exposureOf(environment: GrowthBookEnvironment | undefined, valueType: string): number {
  if (!environment?.enabled) return 0
  // The off variation: false for a boolean feature, else the default value of the environment.
  const off = valueType === 'boolean' ? 'false' : environment.defaultValue
  const on = (value: string) => value !== off
  // The SDK reads the rules in order. Users outside the coverage of a rule go to the next rule.
  let rest = 1
  let exposure = 0
  for (const rule of environment.rules) {
    if (!rule.enabled || targeted(rule)) continue
    const [coverage, share] = catchOf(rule, on)
    exposure += rest * coverage * share
    rest *= 1 - coverage
  }
  exposure += rest * +on(environment.defaultValue)
  return Math.min(1, Math.max(0, exposure))
}

/** The exposure of each feature that is not archived, keyed by its id. */
export function growthbookExposures(
  features: readonly GrowthBookFeature[],
  environment: string,
): Exposures {
  return new Map(
    features
      .filter(feature => !feature.archived)
      .map(feature => [
        feature.id,
        exposureOf(feature.environments[environment], feature.valueType),
      ]),
  )
}

export interface GrowthBookSourceOptions {
  /** The base URL of the API: GrowthBook Cloud, or `https://{domain}/api` when self-hosted. */
  url?: string
  /** A secret API key or a personal access token. */
  token: string
  /** Reads only the features of this project id. */
  project?: string
  /** The environment that users see. GrowthBook starts with one environment: `production`. */
  environment?: string
  fetch?: typeof fetch
  now?: () => number
}

interface FeaturesPage {
  features: GrowthBookFeature[]
  hasMore: boolean
  nextOffset: number | null
}

/** Reads each page of GET /api/v1/features. */
async function readFeatures(options: GrowthBookSourceOptions): Promise<GrowthBookFeature[]> {
  const get = options.fetch ?? fetch
  const features: GrowthBookFeature[] = []
  let offset: number | null = 0
  while (offset !== null) {
    const url = new URL(`${options.url ?? 'https://api.growthbook.io/api'}/v1/features`)
    url.searchParams.set('limit', '100')
    url.searchParams.set('offset', String(offset))
    if (options.project) url.searchParams.set('projectId', options.project)
    const response = await get(url, {
      headers: { authorization: `Bearer ${options.token}`, accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`The GrowthBook API answered ${response.status}`)
    const page = (await response.json()) as FeaturesPage
    features.push(...page.features)
    offset = page.hasMore ? page.nextOffset : null
  }
  return features
}

export function growthbookSource(options: GrowthBookSourceOptions): PolledSource {
  const environment = options.environment ?? 'production'
  return snapshotSource({
    kind: FlagSourceKind.GrowthBook,
    read: async () => growthbookExposures(await readFeatures(options), environment),
    now: options.now,
  })
}
