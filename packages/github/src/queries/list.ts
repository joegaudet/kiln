// The list query of Kiln: one page of the open pull requests of one list, with the fields of
// the row signals, the stack and the branches. tests/queries.test.ts checks it against the
// GitHub schema (FW-1).
// Schema: https://docs.github.com/graphql/reference/queries#search and @octokit/graphql-schema.
import type {
  MergeStateStatus,
  MergeableState,
  PullRequestState,
  ReviewDecision,
  StatusState,
  WireOf,
} from '../enums.ts'

/** The lists of WI-1. */
export type ListKind = 'created' | 'review-requests'

/**
 * The search string of a list. The search syntax of GitHub is not in the schema:
 * https://docs.github.com/search-github/searching-on-github/searching-issues-and-pull-requests
 * The part of FW-1 with a real account checks these strings.
 */
export function listSearch(kind: ListKind): string {
  const base = 'is:pr is:open archived:false'
  return kind === 'created' ? `${base} author:@me` : `${base} review-requested:@me`
}

export const LIST_QUERY = /* GraphQL */ `
  query KilnList($search: String!, $first: Int!, $after: String) {
    rateLimit {
      cost
      remaining
      resetAt
    }
    viewer {
      login
    }
    search(query: $search, type: ISSUE, first: $first, after: $after) {
      issueCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        ... on PullRequest {
          id
          number
          title
          body
          url
          isDraft
          state
          updatedAt
          author {
            login
          }
          repository {
            nameWithOwner
          }
          baseRefName
          headRefName
          headRefOid
          isCrossRepository
          reviewDecision
          mergeable
          mergeStateStatus
          stack {
            number
            size
            baseRefName
          }
          stackEntry {
            position
          }
          statusCheckRollup {
            state
          }
        }
      }
    }
  }
`

/** One node of the list query, as GitHub gives it. */
export interface ListNode {
  id: string
  number: number
  title: string
  /** The description, in Markdown (PullRequest.body). */
  body: string
  url: string
  isDraft: boolean
  state: WireOf<typeof PullRequestState>
  updatedAt: string
  author: { login: string } | null
  repository: { nameWithOwner: string }
  baseRefName: string
  headRefName: string
  headRefOid: string
  isCrossRepository: boolean
  reviewDecision: WireOf<typeof ReviewDecision> | null
  mergeable: WireOf<typeof MergeableState>
  mergeStateStatus: WireOf<typeof MergeStateStatus>
  /** Undefined when GitHub sent no stack fields (FR-5). */
  stack?: { number: number; size: number; baseRefName: string } | null
  stackEntry?: { position: number } | null
  statusCheckRollup: { state: WireOf<typeof StatusState> } | null
}

export interface ListData {
  viewer: { login: string }
  search: {
    issueCount: number
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
    nodes: (ListNode | Record<string, never>)[]
  }
}
