import { describe, expect, expectTypeOf, it } from 'vitest'
import { schema } from '@octokit/graphql-schema'
import {
  CheckAnnotationLevel,
  CheckConclusion,
  CheckStatus,
  GitHubError,
  GitHubErrorKind,
  MergeStateStatus,
  MergeableState,
  Method,
  PullRequestState,
  ReviewDecision,
  ReviewState,
  StatusState,
  type WireOf,
} from '@kiln/github'

interface SchemaType {
  name: string
  enumValues: { name: string }[] | null
}

const types = (schema.json as unknown as { __schema: { types: SchemaType[] } }).__schema.types

/** The values of an enum of the GitHub schema of @octokit/graphql-schema, sorted. */
const schemaEnum = (name: string) =>
  (types.find(type => type.name === name)?.enumValues ?? []).map(value => value.name).sort()

const valuesOf = (values: { value: string }[]) => values.map(member => member.value).sort()

// Each GitHub enum of Kiln has the values of the GitHub schema: no value comes from memory.
describe('the GitHub enums (rebuild FR-7)', () => {
  it.each([
    ['CheckConclusionState', CheckConclusion],
    ['CheckStatusState', CheckStatus],
    ['StatusState', StatusState],
    ['PullRequestReviewDecision', ReviewDecision],
    ['MergeableState', MergeableState],
    ['MergeStateStatus', MergeStateStatus],
    ['PullRequestReviewState', ReviewState],
    ['CheckAnnotationLevel', CheckAnnotationLevel],
    ['PullRequestState', PullRequestState],
  ] as const)('%s has the values of the GitHub schema', (name, cls) => {
    expect(valuesOf(cls.values)).toEqual(schemaEnum(name))
  })

  it('gives the state of a pull request the word of the header', () => {
    expect(PullRequestState.values.map(state => state.label)).toEqual(['Closed', 'Merged', 'Open'])
  })

  it('reads a wire value as its member, and an unknown value as undefined', () => {
    expect(CheckConclusion.valueFor('STARTUP_FAILURE')).toBe(CheckConclusion.StartupFailure)
    expect(CheckConclusion.valueFor('NEW_STATE')).toBeUndefined()
  })

  it('WireOf is the union of the wire values of an enum', () => {
    expectTypeOf<WireOf<typeof MergeableState>>().toEqualTypeOf<
      'CONFLICTING' | 'MERGEABLE' | 'UNKNOWN'
    >()
  })
})

describe('the enums of the client', () => {
  it('has the five kinds of a GitHubError', () => {
    expect(valuesOf(GitHubErrorKind.values)).toEqual(
      ['auth', 'graphql', 'http', 'network', 'rate-limit'].sort(),
    )
    expect(new GitHubError(GitHubErrorKind.RateLimit, 'Wait').kind).toBe(GitHubErrorKind.RateLimit)
  })

  it('has the methods of the REST calls', () => {
    expect(Method.values.map(method => method.value)).toEqual([
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
    ])
  })
})
