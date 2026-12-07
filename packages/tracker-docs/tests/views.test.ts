// The views of the issue list and the issue panel (Kiln Tracker WI-13), on the team HAR of the
// design data set.
import { describe, expect, it } from 'vitest'
import { yjsEngine } from '@dovetail-ts/crdt-yjs'
import { StateCategory } from '@kiln/tracker'
import {
  ActorKind,
  inFlight,
  listedIssues,
  liveRecords,
  planEffect,
  rangeTally,
  StageMark,
  sizeHint,
  stagesOf,
} from '@kiln/tracker-docs'
import { HAR_NOW, harId, harTeam } from '@kiln/tracker-docs/testing'

const engine = yjsEngine({ now: () => 0 })
const har = () => harTeam(engine)

describe('the list (WI-13)', () => {
  it('lists the open issues and the issues that went Live in the last 14 days', () => {
    const rows = listedIssues(har(), HAR_NOW)
    expect(rows.map(row => row.key)).toEqual([
      'HAR-67',
      'HAR-63',
      'HAR-60',
      'HAR-61',
      'HAR-62',
      'HAR-64',
      'HAR-65',
      'HAR-59',
      'HAR-55',
    ])
    expect(rows[0]).toMatchObject({ category: StateCategory.Triage, stateName: 'Triage' })
    expect(rows[4]).toMatchObject({ title: 'The Playwright driver', stateName: 'In review' })
  })

  it('counts the issues in flight and the sum of their medians', () => {
    expect(inFlight(har())).toEqual({ count: 6, medians: 23, triage: 1, unestimated: 1 })
  })
})

describe('the stages of an issue', () => {
  it('gives the days of each stage, and the days so far of the stage now', () => {
    const doc = har()
    expect(stagesOf(doc, harId(62), HAR_NOW)).toEqual([
      { label: 'In progress', state: StageMark.Done, days: 3 },
      { label: 'In review', state: StageMark.Now, days: 2 },
      { label: 'Merged', state: StageMark.Next, days: null },
      { label: 'In release', state: StageMark.Next, days: null },
      { label: 'Live', state: StageMark.Next, days: null },
    ])
    expect(stagesOf(doc, harId(59), HAR_NOW).map(s => [s.state, s.days])).toEqual([
      [StageMark.Done, 2],
      [StageMark.Done, 1],
      [StageMark.Done, null],
      [StageMark.Now, 3],
      [StageMark.Next, null],
    ])
    expect(stagesOf(doc, harId(55), HAR_NOW).at(-1)).toEqual({
      label: 'Live',
      state: StageMark.Now,
      days: null,
    })
    expect(stagesOf(doc, harId(64), HAR_NOW).every(s => s.state === StageMark.Next)).toBe(true)
  })

  it('counts part of a day as one day', () => {
    expect(stagesOf(har(), harId(63), HAR_NOW)[0]).toEqual({
      label: 'In progress',
      state: StageMark.Now,
      days: 1,
    })
  })
})

describe('the history of the team', () => {
  it('reads each Live issue as a record of the forecast', () => {
    const records = liveRecords(har())
    expect(records).toHaveLength(28)
    expect(records.every(r => r.startedAt <= r.mergedAt && r.mergedAt <= r.liveAt)).toBe(true)
  })

  it('checks the ranges of the Live issues (FR-25)', () => {
    expect(rangeTally(har())).toEqual({ count: 28, inside: 22, rate: 22 / 28 })
  })

  it('gives the hint of a median from the Live issues of that size', () => {
    expect(sizeHint(har(), 5)).toEqual({ count: 13, inside: 10, p10: 2, p50: 4, p90: 8 })
    expect(sizeHint(har(), 2)).toEqual({ count: 7, inside: 7, p10: 1, p50: 1, p90: 3 })
    expect(sizeHint(har(), 21)).toBeNull()
  })
})

describe('the effect of an issue on its plan', () => {
  it('gives the points that the range adds to the plan end, after the slack', () => {
    const doc = har()
    expect(planEffect(doc, harId(62))).toEqual({ upTo: 8, critical: true, slack: 0 })
    expect(planEffect(doc, harId(63))).toEqual({ upTo: 5, critical: true, slack: 0 })
    expect(planEffect(doc, harId(64))).toEqual({ upTo: 2, critical: false, slack: 1 })
  })

  it('gives nothing for an issue with no project or no estimate', () => {
    const doc = har()
    expect(planEffect(doc, harId(65))).toBeNull()
    expect(planEffect(doc, harId(67))).toBeNull()
  })

  it('names the actor of each change of state', () => {
    const last = har().history(harId(62)).at(-1)!
    expect(last.actor).toEqual({ kind: ActorKind.Agent, id: 'agent-a' })
  })
})
