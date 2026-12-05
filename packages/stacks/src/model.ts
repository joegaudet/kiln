// The pull request of the list, as the groups and the rows read it (the entity PULL_REQUEST
// of the plan). The app maps each node of the list query of @kiln/github to it.

export type ReviewDecision = 'APPROVED' | 'CHANGES_REQUESTED' | 'REVIEW_REQUIRED' | null
export type ChecksState = 'ERROR' | 'EXPECTED' | 'FAILURE' | 'PENDING' | 'SUCCESS' | null
export type Mergeable = 'CONFLICTING' | 'MERGEABLE' | 'UNKNOWN'
export type MergeStateStatus =
  'BEHIND' | 'BLOCKED' | 'CLEAN' | 'DIRTY' | 'DRAFT' | 'HAS_HOOKS' | 'UNKNOWN' | 'UNSTABLE'

export interface PullRequest {
  /** The node id of GitHub. */
  id: string
  /** owner/name */
  repo: string
  number: number
  title: string
  /** The description, in Markdown. FR-7 reads the magic words in it. */
  body: string
  url: string
  author: string | null
  isDraft: boolean
  /** The base branch. */
  base: string
  /** The head branch. */
  head: string
  isCrossRepository: boolean
  reviewDecision: ReviewDecision
  /** The state of statusCheckRollup, or null with no checks. */
  checks: ChecksState
  mergeable: Mergeable
  mergeStateStatus: MergeStateStatus
  /**
   * The GitHub stack: null when the pull request is in no stack. Undefined when GitHub sent no
   * stack fields; then the groups come from the branches (FR-5).
   */
  stack?: { number: number; size: number; position: number; base: string } | null
  /** The commits that the head is behind the base. Null when it is not known. */
  behindBy: number | null
}
