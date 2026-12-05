import { describe, expect, it } from 'vitest'
import { prNode } from '@kiln/host'
import { PullRequestState, type ContextNode } from '@kiln/github'
import {
  AnnotationLevel,
  DiffView,
  JobState,
  TimelineKind,
  checksOf,
  fromPrNode,
  timelineOf,
} from '@kiln/pr'

/** The first check run of a node, as a check run. */
const checkRun = (contexts: ContextNode[]) =>
  contexts.find(
    (node): node is Extract<ContextNode, { __typename: 'CheckRun' }> =>
      node.__typename === 'CheckRun',
  )!

// The closed sets of the PR frame are real enums (rebuild FR-7).
describe('the enums of the PR frame (rebuild FR-7)', () => {
  it('reads a check run with the conclusion STARTUP_FAILURE as JobState.Failed', () => {
    const node = prNode(226)
    const run = checkRun(node.statusCheckRollup!.contexts.nodes)
    run.status = 'COMPLETED'
    run.conclusion = 'STARTUP_FAILURE'

    const job = checksOf(node).groups[0]!.jobs.find(entry => entry.name === run.name)!

    expect(job.state).toBe(JobState.Failed)
  })

  it('reads a conclusion that GitHub adds later as JobState.Neutral', () => {
    const node = prNode(226)
    const run = checkRun(node.statusCheckRollup!.contexts.nodes)
    run.status = 'COMPLETED'
    ;(run as { conclusion: string }).conclusion = 'A_NEW_CONCLUSION'

    const job = checksOf(node).groups[0]!.jobs.find(entry => entry.name === run.name)!

    expect(job.state).toBe(JobState.Neutral)
  })

  it('has the job states in the order of the Checks tab', () => {
    expect(JobState.values.map(state => state.value)).toEqual([
      'failing',
      'pending',
      'cancelled',
      'passed',
      'skipped',
      'neutral',
    ])
  })

  it('reads the level of an annotation as an AnnotationLevel', () => {
    const job = checksOf(prNode(229)).groups[0]!.jobs[0]!

    expect(job.annotations[0]!.level).toBe(AnnotationLevel.Failure)
  })

  it('gives each item of the timeline a TimelineKind', () => {
    const items = timelineOf(prNode(226), new Map([['virtual/package', 224]]))

    expect(items[4]!.kind).toBe(TimelineKind.Review)
    expect(items.every(item => item.kind instanceof TimelineKind)).toBe(true)
  })

  it('reads the state of the pull request and of each entry of the rail as members', () => {
    const frame = fromPrNode(prNode(226), 'joegaudet')

    expect(frame.state).toBe(PullRequestState.Open)
    expect(frame.rail.length).toBeGreaterThan(0)
    expect(frame.rail.every(entry => entry.state instanceof PullRequestState)).toBe(true)
  })

  it('reads a stored diff view, and an unknown one as undefined', () => {
    expect(DiffView.valueFor('split')).toBe(DiffView.Split)
    expect(DiffView.valueFor('side-by-side')).toBeUndefined()
  })
})
