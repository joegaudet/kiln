// Recorded GitHub answers for the tests and the stories: the list query, the restack query and
// the links query.
// The shapes follow the queries of @kiln/github, which tests/queries.test.ts checks against the
// GitHub schema (FW-1). Each builder gives a full node, and a test changes only its fields.
import type { RailwayEnvironment } from './host.ts'
import type { GraphQLAnswer, ListData, ListNode } from '@kiln/github'

let nextId = 1

/** An open, green pull request of joegaudet/ember-lattice, with the fields that a test changes. */
export function listNode(fields: Partial<ListNode> & { number: number }): ListNode {
  const repo = fields.repository?.nameWithOwner ?? 'joegaudet/ember-lattice'
  return {
    id: `PR_kwDO${nextId++}`,
    title: `Change ${fields.number}`,
    body: '',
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
 * draft with running checks. The search gives the newest first. The descriptions name the issues
 * of FR-7: LAT-41 and LAT-42 are in the Lattice plan, and #231 names no issue.
 */
export function stack12Nodes(): ListNode[] {
  const stack = { number: 12, size: 4, baseRefName: 'main' }
  const rows: Array<[number, string, string, Partial<ListNode>]> = [
    [224, 'Add the virtual package', 'virtual/package', { body: 'Fixes LAT-41' }],
    [
      226,
      'Port the virtualizer test file',
      'virtual/port-tests',
      { body: 'Port the test file of the virtualizer first.\n\nFixes LAT-42' },
    ],
    [
      229,
      'Measure rows with ResizeObserver',
      'virtual/measure',
      {
        body: 'Part of LAT-42',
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

const PRD = 'prd/2026-12-01-lattice-plan'
const ONE_PAGER = 'one-pager/2026-11-30-lattice'
const ADR = 'adr/0003-port-tests-first'

/**
 * links.json of joegaudet/ember-lattice, as skillsaw tree build writes it (version 1): LAT-41 and
 * LAT-42 are WI-7 and WI-8 of the Lattice plan, and DEC-2 of WI-8 has ADR-0003.
 */
export function latticeLinks() {
  return {
    version: 1,
    tracker: { kind: 'linear', space: 'LAT', issueUrl: 'https://linear.app/workbench/issue/{id}' },
    issues: { 'LAT-41': [`${PRD}#WI-7`], 'LAT-42': [`${PRD}#WI-8`] },
    items: {
      [`${PRD}#WI-7`]: {
        title: 'Add the virtual package',
        issue: 'https://linear.app/workbench/issue/LAT-41/add-the-virtual-package',
        reqs: ['FR-1'],
        decisions: [],
        adrs: [],
        depends: [],
      },
      [`${PRD}#WI-8`]: {
        title: 'Port the virtualizer tests',
        issue: 'https://linear.app/workbench/issue/LAT-42/port-the-tests',
        reqs: ['FR-3', 'NFR-1'],
        decisions: ['DEC-2'],
        adrs: [ADR],
        depends: ['WI-7'],
      },
    },
    pages: {
      [PRD]: {
        title: 'Lattice plan',
        kind: 'prd',
        path: 'docs/prd/2026-12-01-lattice-plan/index.html',
        onePager: ONE_PAGER,
        tracker: null,
      },
      [ONE_PAGER]: {
        title: 'Lattice',
        kind: 'one-pager',
        path: 'docs/one-pagers/2026-11-30-lattice/index.html',
        onePager: null,
        tracker: { kind: 'project', url: 'https://linear.app/workbench/project/lattice' },
      },
      [ADR]: {
        title: 'Port the tests first',
        kind: 'adr',
        path: 'docs/adr/0003-port-tests-first/index.html',
        onePager: null,
        tracker: null,
      },
    },
  }
}

/** tree.json of the same knowledge base: only the plan has a claude.ai link. */
export function latticeTree() {
  return {
    title: 'Lattice knowledge base',
    published: { [PRD]: { url: 'https://claude.ai/artifact/LatticePlan', hash: 'abc' } },
  }
}

/** The files of the knowledge base of joegaudet/ember-lattice, by path. */
export function latticeDocs(): Record<string, string> {
  return {
    '.skillsaw/config.json': JSON.stringify({
      tracker: { pagesUrl: 'https://ember-workbench.dev/ember-lattice/' },
    }),
    'docs/links.json': JSON.stringify(latticeLinks()),
    'docs/tree.json': JSON.stringify(latticeTree()),
  }
}

/**
 * The answer of the links query (KilnLinks), from its variables: the files of each repo by path.
 * A repo that is not in `repos` has no file. ember-lattice has the Lattice knowledge base unless
 * `repos` gives it other files.
 */
export function linksAnswer(repos: Record<string, Record<string, string>> = {}) {
  const files: Record<string, Record<string, string>> = {
    'joegaudet/ember-lattice': latticeDocs(),
    ...repos,
  }
  return (variables: Record<string, unknown>): GraphQLAnswer<unknown> => {
    const data: Record<string, unknown> = {}
    const blob = (repo: string, expression: unknown) => {
      const text = files[repo]?.[String(expression).replace(/^HEAD:/, '')]
      return text === undefined ? null : { text, isTruncated: false }
    }
    for (const name of Object.keys(variables)) {
      const index = /^o(\d+)$/.exec(name)?.[1]
      if (index === undefined) continue
      const repo = `${String(variables[`o${index}`])}/${String(variables[`n${index}`])}`
      data[`r${index}`] = {
        config: blob(repo, variables[`c${index}`]),
        links: blob(repo, variables[`l${index}`]),
        tree: blob(repo, variables[`t${index}`]),
      }
    }
    return { data, rateLimit: { cost: 1, remaining: 4988, resetAt: '2026-12-04T21:00:00Z' } }
  }
}

/**
 * The Railway PR environments of Stack #12, as the worker sends them: #224 is live, #226 builds,
 * #229 failed, and #231 has none.
 */
export function railwayEnvironments(): RailwayEnvironment[] {
  const env = (number: number, branch: string, status: string, url: string | null) => ({
    pr: { number, repo: 'joegaudet/ember-lattice', branch },
    status,
    url,
    logsUrl: `https://railway.com/project/kiln-demo/service/docs?environmentId=pr-${number}&id=d${number}`,
  })
  return [
    env(224, 'virtual/package', 'SUCCESS', 'https://lattice-pr-224.up.railway.app'),
    env(226, 'virtual/port-tests', 'BUILDING', null),
    env(229, 'virtual/measure', 'FAILED', null),
  ]
}
