// Recorded GitHub answers for the tests and the stories: the list query and the restack query.
// The shapes follow the queries of @kiln/github, which tests/queries.test.ts checks against the
// GitHub schema (FW-1). Each builder gives a full node, and a test changes only its fields.
import type { GraphQLAnswer, ListData, ListNode } from '@kiln/github'

let nextId = 1

/** An open, green pull request of joegaudet/ember-lattice, with the fields that a test changes. */
export function listNode(fields: Partial<ListNode> & { number: number }): ListNode {
  const repo = fields.repository?.nameWithOwner ?? 'joegaudet/ember-lattice'
  return {
    id: `PR_kwDO${nextId++}`,
    title: `Change ${fields.number}`,
    url: `https://github.com/${repo}/pull/${fields.number}`,
    isDraft: false,
    state: 'OPEN',
    updatedAt: '2026-12-04T10:00:00Z',
    author: { login: 'joegaudet' },
    repository: { nameWithOwner: repo },
    baseRefName: 'main',
    headRefName: `branch-${fields.number}`,
    headRefOid: `${fields.number}`.padStart(40, '0'),
    isCrossRepository: false,
    reviewDecision: 'APPROVED',
    mergeable: 'MERGEABLE',
    mergeStateStatus: 'CLEAN',
    stack: null,
    stackEntry: null,
    statusCheckRollup: { state: 'SUCCESS' },
    ...fields,
  }
}

/**
 * Stack #12 of FR-5 and of the mock-up: #224, #226, #229 and #231 at the positions 1 to 4. #224
 * is green, #226 is behind its base, #229 waits for a review and fails a check, and #231 is a
 * draft with running checks. The search gives the newest first.
 */
export function stack12Nodes(): ListNode[] {
  const stack = { number: 12, size: 4, baseRefName: 'main' }
  const rows: Array<[number, string, string, Partial<ListNode>]> = [
    [224, 'Add the virtual package', 'virtual/package', {}],
    [226, 'Port the virtualizer test file', 'virtual/port-tests', {}],
    [
      229,
      'Measure rows with ResizeObserver',
      'virtual/measure',
      {
        reviewDecision: 'REVIEW_REQUIRED',
        statusCheckRollup: { state: 'FAILURE' },
        mergeStateStatus: 'BLOCKED',
      },
    ],
    [
      231,
      'Add row pinning to the virtualizer',
      'virtual/pinning',
      {
        isDraft: true,
        reviewDecision: 'REVIEW_REQUIRED',
        statusCheckRollup: { state: 'PENDING' },
        mergeStateStatus: 'DRAFT',
      },
    ],
  ]
  return rows
    .map(([number, title, head, fields], i) =>
      listNode({
        number,
        title,
        headRefName: head,
        baseRefName: i === 0 ? 'main' : rows[i - 1]![2],
        stack,
        stackEntry: { position: i + 1 },
        ...fields,
      }),
    )
    .reverse()
}

/** The answer of the list query (KilnList) for these nodes. */
export function listAnswer(
  nodes: ListNode[],
  options: { login?: string; hasNextPage?: boolean; remaining?: number } = {},
): GraphQLAnswer<ListData> {
  return {
    data: {
      viewer: { login: options.login ?? 'joegaudet' },
      search: {
        issueCount: nodes.length,
        pageInfo: { hasNextPage: options.hasNextPage ?? false, endCursor: null },
        nodes,
      },
    },
    rateLimit: { cost: 1, remaining: options.remaining ?? 4990, resetAt: '2026-12-04T21:00:00Z' },
  }
}

/**
 * The answer of the restack query (KilnRestack), from its variables: `behindBy` gives the commits
 * behind for a head branch, and each other head is up to date.
 */
export function restackAnswer(behindBy: Record<string, number> = {}) {
  return (variables: Record<string, unknown>): GraphQLAnswer<unknown> => {
    const data: Record<string, unknown> = {}
    for (const [name, head] of Object.entries(variables)) {
      const index = /^h(\d+)$/.exec(name)?.[1]
      if (index === undefined) continue
      data[`p${index}`] = { ref: { compare: { behindBy: behindBy[String(head)] ?? 0 } } }
    }
    return {
      data,
      rateLimit: { cost: 1, remaining: 4989, resetAt: '2026-12-04T21:00:00Z' },
    }
  }
}
