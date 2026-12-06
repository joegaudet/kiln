// The cycle of a feature (Kiln Tracker PRD FR-32) and the delivery metrics of a team (FR-36).
// A feature is one Benchdog flag and the issues that carry its key (DEC-14). Its cycle comes
// from three sources: the changes of state of its issues, the merges on GitHub, and the audit
// log of Benchdog. All times are calendar time (DEC-8).
import { CycleEventKind, CycleStage, StateCategory } from './enums.ts'
import { percentilesOf, type Percentiles } from './simulate.ts'

const DAY = 86_400_000

/** One event of a cycle. The time is in milliseconds. A step has the exposure after it. */
export interface CycleEvent {
  kind: CycleEventKind
  at: number
  issue?: string
  /** The share of the actors in production that get the feature, from 0 to 1. */
  exposure?: number
}

/**
 * The fields of a Benchdog flag that set its exposure (benchdog `packages/core/src/types.ts`).
 * Kiln reads the flag in the `before` and `after` of an audit entry.
 */
export interface FlagState {
  enabled?: boolean
  offVariation?: string
  gates?: { boolean?: boolean; percentageOfActors?: number; [gate: string]: unknown }
  fallthrough?: { variation: string } | { rollout: { variation: string; weight: number }[] }
  [field: string]: unknown
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/**
 * The share of the actors that get the feature. A flag that is off gives 0, and an open boolean
 * gate gives 1. Else the larger of the percentage-of-actors gate and the share of the fallthrough
 * that is not the off variation. Named actors and groups do not count: they are few, and they
 * are often the owners.
 */
export function exposureOf(flag: FlagState | null | undefined): number {
  if (!flag || flag.enabled === false) return 0
  if (flag.gates?.boolean === true) return 1
  const gate = (flag.gates?.percentageOfActors ?? 0) / 100
  const off = flag.offVariation ?? 'off'
  const serve = flag.fallthrough
  let share = 0
  if (serve && 'variation' in serve) share = serve.variation === off ? 0 : 1
  else if (serve && 'rollout' in serve) {
    const total = serve.rollout.reduce((sum, part) => sum + part.weight, 0)
    const on = serve.rollout.reduce(
      (sum, part) => sum + (part.variation === off ? 0 : part.weight),
      0,
    )
    share = total > 0 ? on / total : 0
  }
  return clamp(Math.max(gate, share))
}

/** The fields of a Benchdog audit entry that Kiln reads (benchdog `packages/core/src/audit.ts`). */
export interface AuditEntryLike {
  action: string
  at: string
  environment: string
  flag?: string
  before?: object | null
  after?: object | null
}

const flagOf = (state: object | null | undefined) => (state ?? null) as FlagState | null

/**
 * The cycle event of one Benchdog audit entry, or null. A change of a flag is a step when it
 * changes the exposure in production. `rollout.halted` and `rollout.completed` come with WI-17.
 */
export function cycleEventOfAudit(
  entry: AuditEntryLike,
  environment = 'production',
): CycleEvent | null {
  if (entry.environment !== environment || !entry.flag) return null
  const at = Date.parse(entry.at)
  const after = exposureOf(flagOf(entry.after))
  switch (entry.action) {
    case 'rollout.halted':
      return { kind: CycleEventKind.Halted, at, exposure: after }
    case 'flag.kill':
      return { kind: CycleEventKind.Killed, at, exposure: 0 }
    case 'rollout.completed':
      return { kind: CycleEventKind.Completed, at }
    case 'flag.delete':
      return { kind: CycleEventKind.Removed, at }
    case 'flag.create':
    case 'flag.update':
    case 'flag.promote':
    case 'schedule.apply':
    case 'rollout.step':
      return after === exposureOf(flagOf(entry.before))
        ? null
        : { kind: CycleEventKind.Step, at, exposure: after }
    default:
      return null
  }
}

/** A change of state of an issue (FR-11): the new state category and its time. */
export interface StateChange {
  issue: string
  to: StateCategory
  at: number
}

/** The cycle event of a change of state, or null. A merge moves an issue to Done (FR-15). */
export function cycleEventOfState(change: StateChange): CycleEvent | null {
  const kind =
    change.to === StateCategory.Started
      ? CycleEventKind.Started
      : change.to === StateCategory.Review
        ? CycleEventKind.Review
        : change.to === StateCategory.Done
          ? CycleEventKind.Merged
          : null
  return kind ? { kind, at: change.at, issue: change.issue } : null
}

/** The days of each stage that is over, or null. */
export interface StageDays {
  build: number | null
  wait: number | null
  rollout: number | null
  bake: number | null
  cleanup: number | null
}

/** What the rollout of a feature did: the signals that a later prediction uses (FR-33). */
export interface RolloutSignals {
  /** Each rise of the exposure. */
  steps: number
  /** Each halt of a guard. */
  halts: number
  /** Each use of the kill switch. */
  kills: number
  /** Each merge after the first step. */
  fixes: number
  /** The days from each halt or kill to the next step over 0. */
  restore: number[]
}

export interface FeatureCycle {
  stage: CycleStage
  /** The start of the stage, or null when the feature is Planned. */
  stageAt: number | null
  startedAt: number | null
  reviewAt: number | null
  /** The last merge before the first step. */
  mergedAt: number | null
  firstStepAt: number | null
  /** The last time the flag reached 100% before Live. */
  fullAt: number | null
  liveAt: number | null
  removedAt: number | null
  days: StageDays
  /** The days from the merge to Live (FR-20). */
  ship: number | null
  signals: RolloutSignals
}

export interface CycleOptions {
  /** The issues of the feature. Without it, the issues of the events. */
  issues?: readonly string[]
}

const days = (from: number | null, to: number | null) =>
  from === null || to === null ? null : Math.max(0, (to - from) / DAY)

/**
 * The cycle of one feature from its events (FR-32). The feature stays in Build until each of
 * its issues has merged. A halt, a kill or a fall under 100% sends it back to Rollout, so the
 * bake always counts from the last time the flag reached 100%.
 */
export function featureCycle(
  events: readonly CycleEvent[],
  options: CycleOptions = {},
): FeatureCycle {
  const sorted = [...events].sort((a, b) => a.at - b.at)
  const issues = new Set(
    options.issues ?? sorted.flatMap(event => (event.issue ? [event.issue] : [])),
  )
  const mergedIssues = new Set<string>()
  const signals: RolloutSignals = { steps: 0, halts: 0, kills: 0, fixes: 0, restore: [] }
  let startedAt: number | null = null
  let reviewAt: number | null = null
  let mergedAt: number | null = null
  let firstStepAt: number | null = null
  let fullAt: number | null = null
  let liveAt: number | null = null
  let removedAt: number | null = null
  let exposure = 0
  let stoppedAt: number | null = null

  const stop = (at: number) => {
    stoppedAt = at
    exposure = 0
    if (liveAt === null) fullAt = null
  }

  for (const event of sorted) {
    const { at } = event
    switch (event.kind) {
      case CycleEventKind.Started:
        startedAt ??= at
        break
      case CycleEventKind.Review:
        startedAt ??= at
        reviewAt ??= at
        break
      case CycleEventKind.Merged:
        startedAt ??= at
        if (event.issue) mergedIssues.add(event.issue)
        if (firstStepAt === null || mergedAt === null) mergedAt = at
        else signals.fixes += 1
        break
      case CycleEventKind.Step: {
        const next = clamp(event.exposure ?? 0)
        if (next > exposure) signals.steps += 1
        if (next > 0 && firstStepAt === null) firstStepAt = at
        if (next > 0 && stoppedAt !== null) {
          signals.restore.push((at - stoppedAt) / DAY)
          stoppedAt = null
        }
        if (liveAt === null) {
          if (next >= 1 && exposure < 1) fullAt = at
          if (next < 1) fullAt = null
        }
        exposure = next
        break
      }
      case CycleEventKind.Halted:
        signals.halts += 1
        stop(at)
        break
      case CycleEventKind.Killed:
        signals.kills += 1
        stop(at)
        break
      case CycleEventKind.Completed:
        if (liveAt === null) {
          fullAt ??= at
          liveAt = at
        }
        break
      case CycleEventKind.Removed:
        removedAt ??= at
        break
    }
  }

  const allMerged = mergedAt !== null && [...issues].every(issue => mergedIssues.has(issue))
  const [stage, stageAt] =
    removedAt !== null
      ? [CycleStage.Removed, removedAt]
      : liveAt !== null
        ? [CycleStage.Live, liveAt]
        : fullAt !== null
          ? [CycleStage.Bake, fullAt]
          : firstStepAt !== null
            ? [CycleStage.Rollout, firstStepAt]
            : allMerged
              ? [CycleStage.Wait, mergedAt]
              : startedAt !== null
                ? [CycleStage.Build, startedAt]
                : [CycleStage.Planned, null]
  const past = (other: CycleStage) => stage.order > other.order

  return {
    stage,
    stageAt,
    startedAt,
    reviewAt,
    mergedAt,
    firstStepAt,
    fullAt,
    liveAt,
    removedAt,
    days: {
      build: past(CycleStage.Build) ? days(startedAt, mergedAt) : null,
      wait: past(CycleStage.Wait) ? days(mergedAt, firstStepAt ?? fullAt ?? liveAt) : null,
      rollout: past(CycleStage.Rollout) ? days(firstStepAt ?? fullAt, fullAt) : null,
      bake: past(CycleStage.Bake) ? days(fullAt, liveAt) : null,
      cleanup: past(CycleStage.Live) ? days(liveAt, removedAt) : null,
    },
    ship: days(mergedAt, liveAt),
    signals,
  }
}

/** The four delivery metrics of a team (FR-36), from the Benchdog events of its features. */
export interface DeliveryMetrics {
  /** The features that went Live. */
  live: number
  /** Live features each week: how often the team ships. */
  perWeek: number
  /** The days from the merge to Live: the lead time of a change. */
  ship: Percentiles | null
  /** The share of the rollouts with a halt or a kill: the rate of failed changes. */
  haltRate: number
  /** The days from a halt or a kill to the next step: the time to restore. */
  restore: Percentiles | null
}

const percentilesOrNull = (values: number[]) =>
  values.length === 0 ? null : percentilesOf([...values].sort((a, b) => a - b))

/** The delivery metrics of the cycles of a team over a window of `weeks` weeks (FR-36). */
export function deliveryMetrics(cycles: readonly FeatureCycle[], weeks: number): DeliveryMetrics {
  const live = cycles.filter(cycle => cycle.liveAt !== null)
  const rolled = cycles.filter(cycle => cycle.firstStepAt !== null)
  const failed = rolled.filter(cycle => cycle.signals.halts + cycle.signals.kills > 0)
  return {
    live: live.length,
    perWeek: weeks > 0 ? live.length / weeks : 0,
    ship: percentilesOrNull(live.flatMap(cycle => (cycle.ship === null ? [] : [cycle.ship]))),
    haltRate: rolled.length === 0 ? 0 : failed.length / rolled.length,
    restore: percentilesOrNull(cycles.flatMap(cycle => cycle.signals.restore)),
  }
}
