import { describe, expect, it } from 'vitest'
import { isGreen, signalsOf } from '@kiln/stacks'
import { pr } from './fixtures.ts'

describe('the four signals of a row (FR-5)', () => {
  it('give a word for the review, the checks, the restack need and the state', () => {
    expect(signalsOf(pr({ number: 1 }))).toEqual({
      review: { value: 'approved', word: 'Approved' },
      checks: { value: 'pass', word: 'Checks pass' },
      restack: { value: 'ok', word: 'Up to date' },
      state: { value: 'open', word: 'Ready' },
    })
  })

  it('say what blocks a pull request', () => {
    expect(
      signalsOf(
        pr({
          number: 1,
          isDraft: true,
          reviewDecision: 'CHANGES_REQUESTED',
          checks: 'FAILURE',
          behindBy: 3,
        }),
      ),
    ).toEqual({
      review: { value: 'changes', word: 'Changes requested' },
      checks: { value: 'fail', word: 'Checks fail' },
      restack: { value: 'needed', word: 'Needs restack' },
      state: { value: 'draft', word: 'Draft' },
    })
  })

  it('show the other values', () => {
    const s = signalsOf(
      pr({
        number: 1,
        reviewDecision: 'REVIEW_REQUIRED',
        checks: 'PENDING',
        behindBy: null,
        mergeable: 'CONFLICTING',
      }),
    )
    expect(s.review.word).toBe('Review required')
    expect(s.checks.word).toBe('Checks run')
    expect(s.restack.word).toBe('Restack unknown')
    expect(s.state.word).toBe('Conflicts')
    expect(signalsOf(pr({ number: 2, reviewDecision: null, checks: null })).review.word).toBe(
      'No review rule',
    )
    expect(signalsOf(pr({ number: 2, checks: null })).checks.word).toBe('No checks')
    expect(signalsOf(pr({ number: 2, checks: 'ERROR' })).checks.value).toBe('fail')
  })
})

describe('green (the glossary)', () => {
  it('is a ready, approved pull request with passing checks, no restack and a clean merge', () => {
    expect(isGreen(pr({ number: 1 }))).toBe(true)
    expect(isGreen(pr({ number: 1, reviewDecision: null }))).toBe(true)
    expect(isGreen(pr({ number: 1, mergeStateStatus: 'HAS_HOOKS' }))).toBe(true)
  })

  it.each([
    ['a draft', { isDraft: true }],
    ['a review required', { reviewDecision: 'REVIEW_REQUIRED' as const }],
    ['a failing check', { checks: 'FAILURE' as const }],
    ['a running check', { checks: 'PENDING' as const }],
    ['a restack need', { behindBy: 1 }],
    ['an unknown restack need', { behindBy: null }],
    ['a conflict', { mergeable: 'CONFLICTING' as const }],
    ['a blocked merge', { mergeStateStatus: 'BLOCKED' as const }],
  ])('is not %s', (_name, fields) => {
    expect(isGreen(pr({ number: 1, ...fields }))).toBe(false)
  })
})
