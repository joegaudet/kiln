// Reads the shared vectors of the feature cycles (Kiln Tracker PRD, NFR-2) into the types of the
// package: the past features of a team, and a new feature at five points of its cycle.
import {
  CycleEventKind,
  featureCycle,
  signalsOf,
  type CycleEvent,
  type CurrentFeature,
  type Estimate,
  type PastFeature,
} from '@kiln/tracker'
import cycles from '../spec/vectors/feature-cycles.json'

export { cycles }

const DAY = 86_400_000
const T0 = Date.parse(cycles.t0)

/** The time of a day of the vectors, in milliseconds. */
export const dayAt = (day: number) => T0 + day * DAY

interface VectorEvent {
  kind: string
  day: number
  issue?: string
  exposure?: number
}

interface VectorIssue {
  key: string
  team: string
  estimate: Estimate
}

export const eventsOf = (events: readonly VectorEvent[]): CycleEvent[] =>
  events.map(({ kind, day, issue, exposure }) => ({
    kind: CycleEventKind.valueFor(kind) as CycleEventKind,
    at: dayAt(day),
    ...(issue === undefined ? {} : { issue }),
    ...(exposure === undefined ? {} : { exposure }),
  }))

interface VectorFeature {
  flag: string
  issues: VectorIssue[]
  guards: number
  approval: boolean
}

function featureOf(feature: VectorFeature, events: readonly VectorEvent[]) {
  const cycle = featureCycle(eventsOf(events), { issues: feature.issues.map(issue => issue.key) })
  const signals = signalsOf(feature.issues, {
    guards: feature.guards,
    approval: feature.approval,
    halts: cycle.signals.halts + cycle.signals.kills,
  })
  return { cycle, signals }
}

/** The 40 Live features of the history. */
export const history: PastFeature[] = cycles.features.map(feature => ({
  flag: feature.flag,
  estimates: feature.issues.map(issue => issue.estimate),
  ...featureOf(feature, feature.events),
}))

/** The names of the five points of the new feature. */
export type CurrentName = Exclude<keyof typeof cycles.expected, 'backtest'>

/** The new feature of the vectors at one point of its cycle. */
export function currentOf(name: CurrentName): CurrentFeature {
  const point = cycles.current.find(entry => entry.name === name)
  if (!point) throw new Error(`no point ${name}`)
  const merged = new Set(
    point.events.flatMap(event => (event.kind === 'merged' && event.issue ? [event.issue] : [])),
  )
  return {
    flag: cycles.feature.flag,
    remaining: cycles.feature.issues
      .filter(issue => !merged.has(issue.key))
      .map(issue => issue.estimate),
    now: dayAt(point.now),
    ...featureOf(cycles.feature, point.events),
  }
}
