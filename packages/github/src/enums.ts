// The closed sets of the GitHub API that Kiln reads, as real enums (rebuild plan FR-7). The
// values come from the schema of @octokit/graphql-schema 16.0.0, and tests/enums.test.ts checks
// each one against it: https://docs.github.com/graphql/reference/enums
import { Enum } from '@real-enums/core'
import type { Members } from '@real-enums/core'

/**
 * The wire values of an enum: the union of the values of its members. A query type keeps the
 * text that GitHub sends, and the enum is its one source.
 */
export type WireOf<C extends { prototype: Enum }> = Members<C, C['prototype']>['value']

/** CheckConclusionState: how a check run ended. */
export class CheckConclusion extends Enum {
  static ActionRequired = CheckConclusion.of('ACTION_REQUIRED')
  static Cancelled = CheckConclusion.of('CANCELLED')
  static Failure = CheckConclusion.of('FAILURE')
  static Neutral = CheckConclusion.of('NEUTRAL')
  static Skipped = CheckConclusion.of('SKIPPED')
  static Stale = CheckConclusion.of('STALE')
  static StartupFailure = CheckConclusion.of('STARTUP_FAILURE')
  static Success = CheckConclusion.of('SUCCESS')
  static TimedOut = CheckConclusion.of('TIMED_OUT')
}

/** CheckStatusState: where a check run is. */
export class CheckStatus extends Enum {
  static Completed = CheckStatus.of('COMPLETED')
  static InProgress = CheckStatus.of('IN_PROGRESS')
  static Pending = CheckStatus.of('PENDING')
  static Queued = CheckStatus.of('QUEUED')
  static Requested = CheckStatus.of('REQUESTED')
  static Waiting = CheckStatus.of('WAITING')
}

/** StatusState: the state of a commit status, and of the check rollup of a commit. */
export class StatusState extends Enum {
  static Error = StatusState.of('ERROR')
  static Expected = StatusState.of('EXPECTED')
  static Failure = StatusState.of('FAILURE')
  static Pending = StatusState.of('PENDING')
  static Success = StatusState.of('SUCCESS')
}

/** PullRequestReviewDecision: what the review rules of the base branch say. */
export class ReviewDecision extends Enum {
  static Approved = ReviewDecision.of('APPROVED')
  static ChangesRequested = ReviewDecision.of('CHANGES_REQUESTED')
  static ReviewRequired = ReviewDecision.of('REVIEW_REQUIRED')
}

/** MergeableState: whether the pull request has conflicts. */
export class MergeableState extends Enum {
  static Conflicting = MergeableState.of('CONFLICTING')
  static Mergeable = MergeableState.of('MERGEABLE')
  static Unknown = MergeableState.of('UNKNOWN')
}

/** MergeStateStatus: whether GitHub can merge the pull request now. */
export class MergeStateStatus extends Enum {
  static Behind = MergeStateStatus.of('BEHIND')
  static Blocked = MergeStateStatus.of('BLOCKED')
  static Clean = MergeStateStatus.of('CLEAN')
  static Dirty = MergeStateStatus.of('DIRTY')
  static Draft = MergeStateStatus.of('DRAFT')
  static HasHooks = MergeStateStatus.of('HAS_HOOKS')
  static Unknown = MergeStateStatus.of('UNKNOWN')
  static Unstable = MergeStateStatus.of('UNSTABLE')
}

/** PullRequestState: open, closed or merged. The label is the word of the PR frame header. */
export class PullRequestState extends Enum {
  static Closed = PullRequestState.of('CLOSED')
  static Merged = PullRequestState.of('MERGED')
  static Open = PullRequestState.of('OPEN')

  override get label(): string {
    return this.value.charAt(0) + this.value.slice(1).toLowerCase()
  }
}

/** PullRequestReviewState: the state of one review. */
export class ReviewState extends Enum {
  static Approved = ReviewState.of('APPROVED')
  static ChangesRequested = ReviewState.of('CHANGES_REQUESTED')
  static Commented = ReviewState.of('COMMENTED')
  static Dismissed = ReviewState.of('DISMISSED')
  static Pending = ReviewState.of('PENDING')
}

/** CheckAnnotationLevel: the level of an annotation of a check run. */
export class CheckAnnotationLevel extends Enum {
  static Failure = CheckAnnotationLevel.of('FAILURE')
  static Notice = CheckAnnotationLevel.of('NOTICE')
  static Warning = CheckAnnotationLevel.of('WARNING')
}

/** Why a call to GitHub failed. The desktop sends the value through IPC, and reads it back. */
export class GitHubErrorKind extends Enum {
  static Auth = GitHubErrorKind.of('auth')
  static RateLimit = GitHubErrorKind.of('rate-limit')
  static GraphQL = GitHubErrorKind.of('graphql')
  static Http = GitHubErrorKind.of('http')
  static Network = GitHubErrorKind.of('network')
}

/** The methods of a REST call. The desktop sends the value through IPC. */
export class Method extends Enum {
  static Get = Method.of('GET')
  static Post = Method.of('POST')
  static Put = Method.of('PUT')
  static Patch = Method.of('PATCH')
  static Delete = Method.of('DELETE')
}
