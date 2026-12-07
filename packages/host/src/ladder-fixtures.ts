// The recorded tree.json of a branch with a polish ladder, and the answer of the ladders query
// (KilnLadders, FR-13 of the ladders and insights PRD). The shapes follow laddersQuery of
// @kiln/github, which tests/queries.test.ts checks against the GitHub schema (FW-1).
import type { GraphQLAnswer } from '@kiln/github'

/**
 * tree.json of the skillsaw example knowledge base, as skillsaw tree build wrote it: the ladder of
 * the branch feat/design-skill, with 2 rungs. From site/examples/skillsaw/tree.json of
 * joegaudet/skillsaw at commit 50acd3db01621959f3e628e123f7937d259cb41d.
 */
export function skillsawTree() {
  return {
    title: 'Knowledge base of the examples',
    owner: 'switchyard',
    groups: [
      {
        id: 'coverage',
        title: 'Coverage command',
        summary: 'The plan, the review, the requirements and the first decision.',
      },
      {
        id: 'fetch',
        title: 'Fetch, with retries',
        summary: 'The proof that the example app works.',
      },
      {
        id: 'quality',
        title: 'Branch feat/design-skill',
        summary: 'Three quality reports: before and after two polish rounds.',
      },
    ],
    place: {
      'one-pager/2026-12-02-coverage-command': {
        group: 'coverage',
      },
      'walkthrough/2026-12-02-fetch-with-retries': {
        group: 'fetch',
      },
      'quality/2026-12-02-feat-design-skill': {
        group: 'quality',
        order: 1,
      },
      'quality/2026-12-02-feat-design-skill-02': {
        group: 'quality',
        order: 2,
      },
      'quality/2026-12-02-feat-design-skill-03': {
        group: 'quality',
        order: 3,
      },
    },
    up: {
      title: 'Ember Workbench',
      url: 'https://ember-workbench.dev/knowledge-base/',
    },
    artifacts: {
      'polish/feat-design-skill': {
        title: 'feat: design a machine as one interactive page',
        branch: 'feat/design-skill',
        state: 'open',
        parent: 'quality/2026-12-02-feat-design-skill',
        parentFrom: 'flag',
        rungs: [
          {
            round: 1,
            rounds: 2,
            date: '2026-12-02',
            author: 'Joe Gaudet (agent)',
            url: 'https://joegaudet.com/skillsaw/examples/skillsaw/quality/2026-12-02-feat-design-skill-02/index.html',
            head: 'c70d6f5',
            health: [64, 69],
            open: {
              Important: 8,
              Nit: 8,
            },
          },
          {
            round: 2,
            rounds: 2,
            date: '2026-12-02',
            author: 'Joe Gaudet (agent)',
            url: 'https://joegaudet.com/skillsaw/examples/skillsaw/quality/2026-12-02-feat-design-skill-03/index.html',
            head: '32303eb',
            health: [69, 74],
            open: {
              Important: 5,
              Nit: 9,
            },
          },
        ],
      },
    },
  }
}

/**
 * The answer of the ladders query, from its variables: `trees` gives the text of tree.json for a
 * head commit, and each other head has no tree.json.
 */
export function laddersAnswer(trees: Record<string, string> = {}) {
  return (variables: Record<string, unknown>): GraphQLAnswer<unknown> => {
    const data: Record<string, unknown> = {}
    for (const [name, expression] of Object.entries(variables)) {
      const index = /^e(\d+)$/.exec(name)?.[1]
      if (index === undefined) continue
      const text = trees[String(expression).split(':')[0] ?? '']
      data[`p${index}`] = { tree: text === undefined ? null : { text, isTruncated: false } }
    }
    return { data, rateLimit: { cost: 1, remaining: 4987, resetAt: '2026-12-04T21:00:00Z' } }
  }
}

/** A finding of a rung (FR-16): RungFinding of packages/cli/src/tree/core.ts of skillsaw. */
function finding(
  severity: string,
  pass: string,
  state: string,
  text: string,
  file: string,
  line?: number,
) {
  return { pass, severity, file, ...(line === undefined ? {} : { line }), state, finding: text }
}

/** The findings of each round of #226 (FR-16). #229 has an older rung, with no findings. */
const FINDINGS_226 = [
  [
    finding(
      'Important',
      'code-quality',
      'fixed',
      'measure() reads the layout in a loop.',
      'packages/virtual/src/measure.ts',
      40,
    ),
  ],
  [
    finding(
      'Nit',
      'code-quality',
      'fixed',
      'The name m is short.',
      'packages/virtual/src/measure.ts',
      12,
    ),
    finding(
      'Important',
      'code-review',
      'not-fixed',
      'The test does not wait for the observer.',
      'packages/virtual/tests/measure.test.ts',
    ),
  ],
]

/** A rung of the polish fixtures, with the health after the round. */
function rung(
  round: number,
  rounds: number,
  head: string,
  health: [number, number],
  findings?: unknown[],
) {
  return {
    ...(findings === undefined ? {} : { findings }),
    round,
    rounds,
    date: '2026-12-05',
    author: 'Joe Gaudet (agent)',
    url: `https://claude.ai/artifact/Round${round}`,
    head,
    health,
    open: { Important: 1 },
  }
}

/**
 * tree.json of joegaudet/ember-lattice with the ladders of Stack #12 (FR-14 and FR-15 of the
 * ladders and insights PRD): #226 has 2 rungs, health 72 and then 81, each with its findings
 * (FR-16), and #229 has 1 older rung with no findings, health 74. #224 and #231 have no ladder.
 */
export function polishTree() {
  return {
    title: 'Ember Lattice',
    owner: 'joegaudet',
    groups: [],
    place: {},
    artifacts: {
      'polish/virtual-port-tests': {
        title: 'Port the virtualizer test file',
        branch: 'virtual/port-tests',
        pr: 226,
        state: 'open',
        rungs: [
          rung(1, 2, 'b226001', [64, 72], FINDINGS_226[0]),
          rung(2, 2, 'b226002', [72, 81], FINDINGS_226[1]),
        ],
      },
      'polish/virtual-measure': {
        title: 'Measure rows with ResizeObserver',
        branch: 'virtual/measure',
        pr: 229,
        state: 'open',
        rungs: [rung(1, 1, 'b229001', [70, 74])],
      },
    },
  }
}

/**
 * The answers of the compare call (FR-15) for the ladders of polishTree, at the head commits of
 * stack12Nodes: #226 was rebased onto a new base after its last round (diverged), and #229 has
 * one commit after its last round (ahead). The fields are those of commit-comparison.
 */
export function polishRest(): Array<[string, { data: unknown }]> {
  const head = (n: number) => `${n}`.padStart(40, '0')
  const path = (rung: string, n: number) =>
    `GET /repos/joegaudet/ember-lattice/compare/${rung}...${head(n)}?per_page=1`
  return [
    [path('b226002', 226), { data: { status: 'diverged', ahead_by: 0, behind_by: 1 } }],
    [path('b229001', 229), { data: { status: 'ahead', ahead_by: 1, behind_by: 0 } }],
  ]
}
