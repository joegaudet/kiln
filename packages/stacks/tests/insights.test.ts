import { describe, expect, it } from 'vitest'
import { insightBadge, insightRows, newInsights, parseLinks } from '@kiln/stacks'
import { latticeLinks } from '@kiln/host'
import { pr } from './fixtures.ts'

const REPO = 'joegaudet/ember-lattice'
const links = () => parseLinks(JSON.stringify(latticeLinks()))
/** The live state of #241, the insight pull request of console-log-in-src: it merged. */
const MERGED = new Map([[241, 'MERGED']])

/** An open insight pull request of the list: the title prefix and the head insights/<id>. */
const insightPr = (number: number, id: string, title = 'A raw color in the CSS') =>
  pr({ number, repo: REPO, head: `insights/${id}`, title: `Coder insights: ${title}` })

describe('insightRows', () => {
  it('gives each group of links.json its kind, state, evidence, insight pull request and recurrence (FR-23)', () => {
    const rows = insightRows(REPO, links(), [], MERGED)
    expect(rows.map(row => row.id)).toEqual([
      'raw-colors-in-css',
      'console-log-in-src',
      'dialog-focus-return',
      'skipped-a11y-audit',
    ])
    expect(rows.find(row => row.id === 'dialog-focus-return')).toEqual({
      id: 'dialog-focus-return',
      title: 'A dialog does not return the focus',
      kind: 'review-guide',
      state: 'measured',
      pr: 'https://github.com/joegaudet/ember-lattice/pull/210',
      prNumber: 210,
      evidence: [188, 195, 201, 226],
      recurrence: '3 of the 10 polished pull requests before, 1 of the 10 after (−67%)',
      live: false,
    })
    expect(rows.find(row => row.id === 'raw-colors-in-css')).toMatchObject({
      state: 'listed',
      pr: null,
      prNumber: null,
      recurrence: null,
    })
  })

  it('shows Merged for a recorded open group whose pull request merged (FR-23)', () => {
    const row = insightRows(REPO, links(), [], new Map([[241, 'MERGED']])).find(
      row => row.id === 'console-log-in-src',
    )
    expect(row?.state).toBe('merged')
  })

  it('shows Dismissed for a recorded open group whose pull request closed with no merge (FR-23)', () => {
    const row = insightRows(REPO, links(), [], new Map([[241, 'CLOSED']])).find(
      row => row.id === 'console-log-in-src',
    )
    expect(row?.state).toBe('dismissed')
  })

  it('keeps the recorded Open when the pull request is not in the list and its live state is open or not read (FR-23)', () => {
    for (const states of [new Map([[241, 'OPEN']]), new Map<number, string>()]) {
      const row = insightRows(REPO, links(), [], states).find(
        row => row.id === 'console-log-in-src',
      )
      expect(row?.state).toBe('open')
    }
  })

  it('keeps Open for a recorded open group whose pull request is open in the list (FR-23)', () => {
    const open = pr({
      number: 241,
      repo: REPO,
      head: 'insights/console-log-in-src',
      title: 'Coder insights: A console.log stays in src',
    })
    const row = insightRows(REPO, links(), [open]).find(row => row.id === 'console-log-in-src')
    expect(row?.state).toBe('open')
  })

  it('puts an open insight pull request of the list on its listed group, and keeps a group with no record (FR-23)', () => {
    const rows = insightRows(
      REPO,
      links(),
      [
        insightPr(250, 'raw-colors-in-css'),
        insightPr(251, 'todo-in-tests', 'A TODO stays in the tests'),
        // Not an insight pull request: the head is not insights/*, or the title has no prefix.
        pr({ number: 252, repo: REPO, head: 'feat/x', title: 'Coder insights: no' }),
        pr({ number: 253, repo: REPO, head: 'insights/x', title: 'Something else' }),
        // Another repo.
        { ...insightPr(254, 'other'), repo: 'joegaudet/other' },
      ],
      MERGED,
    )
    expect(rows.slice(0, 2)).toEqual([
      {
        id: 'raw-colors-in-css',
        title: 'A raw color in the CSS',
        kind: 'check',
        state: 'open',
        pr: 'https://github.com/joegaudet/ember-lattice/pull/250',
        prNumber: 250,
        evidence: [205, 214, 221],
        recurrence: null,
        live: true,
      },
      {
        id: 'todo-in-tests',
        title: 'A TODO stays in the tests',
        kind: '',
        state: 'open',
        pr: 'https://github.com/joegaudet/ember-lattice/pull/251',
        prNumber: 251,
        evidence: [],
        recurrence: null,
        live: true,
      },
    ])
    expect(rows).toHaveLength(5)
  })

  it('gives no rows with no links and no open insight pull request', () => {
    expect(insightRows(REPO, null, [])).toEqual([])
  })

  it('writes the recurrence of a merged group with fewer than 10 after as "so far"', () => {
    const file = latticeLinks()
    file.insights['console-log-in-src'] = {
      ...file.insights['console-log-in-src']!,
      state: 'merged',
      recurrence: { before: [0, 10], after: [1, 6] },
    } as (typeof file.insights)['console-log-in-src']
    const row = insightRows(REPO, parseLinks(JSON.stringify(file)), []).find(
      row => row.id === 'console-log-in-src',
    )
    expect(row?.recurrence).toBe('0 of the 10 polished pull requests before, 1 of 6 so far')
  })
})

describe('newInsights and insightBadge', () => {
  it('counts the open insight pull requests that the user did not see (FR-25)', () => {
    const rows = insightRows(REPO, links(), [insightPr(250, 'raw-colors-in-css')])
    expect(newInsights(rows, new Set())).toEqual([
      'https://github.com/joegaudet/ember-lattice/pull/250',
    ])
    expect(insightBadge(1)).toBe('1 insight')
    expect(insightBadge(2)).toBe('2 insights')
  })

  it('does not count a recorded Open with no live state, and counts one with a live Open (FR-25)', () => {
    expect(newInsights(insightRows(REPO, links(), []), new Set())).toEqual([])
    const live = insightRows(REPO, links(), [], new Map([[241, 'OPEN']]))
    expect(newInsights(live, new Set())).toEqual([
      'https://github.com/joegaudet/ember-lattice/pull/241',
    ])
  })

  it('counts only the insight pull request that is new since the last visit (FR-25)', () => {
    const rows = insightRows(REPO, links(), [
      insightPr(250, 'raw-colors-in-css'),
      insightPr(251, 'todo-in-tests', 'A TODO stays in the tests'),
    ])
    const seen = new Set(['https://github.com/joegaudet/ember-lattice/pull/250'])
    expect(newInsights(rows, seen)).toEqual(['https://github.com/joegaudet/ember-lattice/pull/251'])
  })

  it('counts nothing after the user saw the screen (FR-25)', () => {
    const rows = insightRows(REPO, links(), [insightPr(250, 'raw-colors-in-css')])
    const seen = new Set(rows.flatMap(row => (row.pr ? [row.pr] : [])))
    expect(newInsights(rows, seen)).toEqual([])
  })
})
