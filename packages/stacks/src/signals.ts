import type { PullRequest } from './model.ts'

export interface Signal<V extends string> {
  value: V
  /** The word next to the icon. A row never shows a signal with an icon only (NFR-7). */
  word: string
}

export interface Signals {
  review: Signal<'approved' | 'changes' | 'required' | 'none'>
  checks: Signal<'pass' | 'fail' | 'running' | 'none'>
  restack: Signal<'ok' | 'needed' | 'unknown'>
  state: Signal<'open' | 'draft' | 'conflict'>
}

/** The four signals of a row: the review, the checks, the restack need and the state (FR-5). */
export function signalsOf(pr: PullRequest): Signals {
  return {
    review: review(pr),
    checks: checks(pr),
    restack: restack(pr),
    state: pr.isDraft
      ? { value: 'draft', word: 'Draft' }
      : pr.mergeable === 'CONFLICTING'
        ? { value: 'conflict', word: 'Conflicts' }
        : { value: 'open', word: 'Ready' },
  }
}

function review(pr: PullRequest): Signals['review'] {
  switch (pr.reviewDecision) {
    case 'APPROVED':
      return { value: 'approved', word: 'Approved' }
    case 'CHANGES_REQUESTED':
      return { value: 'changes', word: 'Changes requested' }
    case 'REVIEW_REQUIRED':
      return { value: 'required', word: 'Review required' }
    default:
      return { value: 'none', word: 'No review rule' }
  }
}

function checks(pr: PullRequest): Signals['checks'] {
  switch (pr.checks) {
    case 'SUCCESS':
      return { value: 'pass', word: 'Checks pass' }
    case 'FAILURE':
    case 'ERROR':
      return { value: 'fail', word: 'Checks fail' }
    case 'PENDING':
    case 'EXPECTED':
      return { value: 'running', word: 'Checks run' }
    default:
      return { value: 'none', word: 'No checks' }
  }
}

function restack(pr: PullRequest): Signals['restack'] {
  if (pr.behindBy === null) return { value: 'unknown', word: 'Restack unknown' }
  return pr.behindBy > 0
    ? { value: 'needed', word: 'Needs restack' }
    : { value: 'ok', word: 'Up to date' }
}

/** GitHub says that it can merge: MergeStateStatus CLEAN, HAS_HOOKS or UNSTABLE. */
const CAN_MERGE = new Set(['CLEAN', 'HAS_HOOKS', 'UNSTABLE'])

/**
 * Green (the glossary): ready for review, the required reviews approve it, the checks pass, it
 * needs no restack, and GitHub says that it can merge. A rule of the branch, such as resolved
 * threads, makes the merge state BLOCKED.
 */
export function isGreen(pr: PullRequest): boolean {
  return (
    !pr.isDraft &&
    (pr.reviewDecision === 'APPROVED' || pr.reviewDecision === null) &&
    (pr.checks === 'SUCCESS' || pr.checks === null) &&
    pr.behindBy === 0 &&
    pr.mergeable === 'MERGEABLE' &&
    CAN_MERGE.has(pr.mergeStateStatus)
  )
}
