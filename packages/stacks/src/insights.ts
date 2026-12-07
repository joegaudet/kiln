// The Coder insights of a repo (FR-23 and FR-25 of the ladders and insights PRD): the groups of
// links.json, with the open insight pull requests of the list on top (DEC-13).
import type { Read } from '@kiln/github'
import type { LinksFile } from './links.ts'
import type { PullRequest } from './model.ts'

/** One Coder insights group of a repo, with its live state. */
export interface InsightRow {
  id: string
  title: string
  /** check, review-guide, rule or skill. Empty for an open pull request with no record yet. */
  kind: string
  /** listed, open, merged, measured or dismissed. */
  state: string
  /** The URL of the insight pull request (https), or null. */
  pr: string | null
  prNumber: number | null
  /** The numbers of the evidence pull requests. */
  evidence: number[]
  /** The recurrence text, or null with no recurrence. */
  recurrence: string | null
}

const PREFIX = 'Coder insights:'
const HEAD = 'insights/'
/** The order of the pane of skillsaw: open, listed, merged, measured, dismissed. */
const ORDER = ['open', 'listed', 'merged', 'measured', 'dismissed']
const rank = (state: string) => (ORDER.includes(state) ? ORDER.indexOf(state) : ORDER.length)

/** True for an insight pull request: the title prefix "Coder insights:" and the head insights/*. */
export const isInsightPr = (pr: PullRequest): boolean =>
  pr.title.startsWith(PREFIX) && pr.head.startsWith(HEAD)

const numberOf = (url: string | null): number | null => {
  const found = url ? /\/pull\/(\d+)$/.exec(url)?.[1] : undefined
  return found ? Number(found) : null
}

/** For example "3 of the 10 polished pull requests before, 1 of the 10 after (−67%)". */
export function recurrenceText(
  recurrence: { readonly before: readonly number[]; readonly after: readonly number[] } | null,
): string | null {
  if (!recurrence) return null
  const [before = 0, beforeOf = 0] = recurrence.before
  const [after = 0, afterOf = 0] = recurrence.after
  const head = `${before} of the ${beforeOf} polished pull requests before`
  if (afterOf < 10) return `${head}, ${after} of ${afterOf} so far`
  const tail = `${head}, ${after} of the ${afterOf} after`
  if (before === 0 || beforeOf === 0) return tail
  const change = Math.round(((after / afterOf - before / beforeOf) / (before / beforeOf)) * 100)
  return `${tail} (${change < 0 ? `−${-change}` : `+${change}`}%)`
}

/**
 * The groups of one repo, with the live state (DEC-13). An open insight pull request of the list
 * sets its group to open, by its head insights/<id>, and an open pull request with no group gets
 * a row of its own. links.json is on the default branch, and the insight pull request carries the
 * record of its group. So a recorded open with no open pull request means the pull request merged.
 * shortcut: only the pull requests of the list that shows feed the live state. On Review requests,
 * or with more than one page, an open insight pull request with no record is not shown; read the
 * insight pull requests of the repo when the owner wants them there.
 */
export function insightRows(
  repo: string,
  links: Read<LinksFile> | null,
  prs: readonly PullRequest[],
): InsightRow[] {
  const open = new Map(
    prs
      .filter(pr => pr.repo === repo && isInsightPr(pr))
      .map(pr => [pr.head.slice(HEAD.length), pr]),
  )
  const rows: InsightRow[] = Object.entries(links?.insights ?? {}).map(([id, group]) => {
    const live = open.get(id)
    open.delete(id)
    const state = live ? 'open' : group.state === 'open' ? 'merged' : group.state
    const pr = live?.url ?? group.pr
    return {
      id,
      title: group.title,
      kind: group.kind,
      state,
      pr,
      prNumber: live?.number ?? numberOf(group.pr),
      evidence: [...group.evidence],
      recurrence: recurrenceText(group.recurrence),
    }
  })
  for (const [id, pr] of open)
    rows.push({
      id,
      title: pr.title.slice(PREFIX.length).trim(),
      kind: '',
      state: 'open',
      pr: pr.url,
      prNumber: pr.number,
      evidence: [],
      recurrence: null,
    })
  return rows.sort((a, b) => rank(a.state) - rank(b.state))
}

/** The URLs of the open insight pull requests that the user did not see (FR-25). */
export const newInsights = (rows: readonly InsightRow[], seen: ReadonlySet<string>): string[] =>
  rows.flatMap(row => (row.state === 'open' && row.pr && !seen.has(row.pr) ? [row.pr] : []))

/** The text of the badge, for example "1 insight" (FR-25). */
export const insightBadge = (count: number): string =>
  `${count} ${count === 1 ? 'insight' : 'insights'}`
