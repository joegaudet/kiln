// The Checks tab (FR-11): the jobs of statusCheckRollup by workflow, and the end of the log of a
// failed job.
import type { CheckConclusion, ContextNode, PrNode } from '@kiln/github'

export type JobState = 'failing' | 'pending' | 'cancelled' | 'passed' | 'skipped' | 'neutral'

export interface Annotation {
  path: string
  line: number
  endLine: number
  level: 'failure' | 'warning' | 'notice'
  title: string | null
  message: string
}

export interface CheckJob {
  /** The id of the check run, which is the id of its job, for the log. Null for a status. */
  id: number | null
  name: string
  state: JobState
  url: string | null
  description: string | null
  annotations: Annotation[]
}

export interface CheckGroup {
  workflow: string
  jobs: CheckJob[]
}

export interface Checks {
  groups: CheckGroup[]
  /** For example "1 failing, 17 passed". */
  summary: string
  failing: number
}

export const STATUSES = 'Commit statuses'
const ORDER: JobState[] = ['failing', 'pending', 'cancelled', 'passed', 'skipped', 'neutral']

const FROM_CONCLUSION: Record<CheckConclusion, JobState> = {
  ACTION_REQUIRED: 'failing',
  FAILURE: 'failing',
  STARTUP_FAILURE: 'failing',
  TIMED_OUT: 'failing',
  CANCELLED: 'cancelled',
  STALE: 'cancelled',
  SUCCESS: 'passed',
  SKIPPED: 'skipped',
  NEUTRAL: 'neutral',
}

function job(node: ContextNode): { workflow: string; job: CheckJob } {
  if (node.__typename === 'StatusContext') {
    const state: JobState =
      node.state === 'SUCCESS'
        ? 'passed'
        : node.state === 'PENDING' || node.state === 'EXPECTED'
          ? 'pending'
          : 'failing'
    return {
      workflow: STATUSES,
      job: {
        id: null,
        name: node.context,
        state,
        url: node.targetUrl,
        description: node.description,
        annotations: [],
      },
    }
  }
  const state: JobState =
    node.status !== 'COMPLETED' || node.conclusion === null
      ? 'pending'
      : FROM_CONCLUSION[node.conclusion]
  return {
    workflow: node.checkSuite?.workflowRun?.workflow.name ?? STATUSES,
    job: {
      id: node.databaseId,
      name: node.name,
      state,
      url: node.detailsUrl,
      description: null,
      annotations: (node.annotations?.nodes ?? []).map(annotation => ({
        path: annotation.path,
        line: annotation.location.start.line,
        endLine: annotation.location.end.line,
        level: (annotation.annotationLevel?.toLowerCase() ?? 'notice') as Annotation['level'],
        title: annotation.title,
        message: annotation.message,
      })),
    },
  }
}

const rank = (state: JobState) => ORDER.indexOf(state)

/** The jobs by workflow: the groups with a failed job first, and in a group the failed jobs first. */
export function checksOf(node: PrNode): Checks {
  const groups = new Map<string, CheckJob[]>()
  for (const context of node.statusCheckRollup?.contexts.nodes ?? []) {
    const { workflow, job: entry } = job(context)
    groups.set(workflow, [...(groups.get(workflow) ?? []), entry])
  }
  const list = [...groups].map(([workflow, jobs]) => ({
    workflow,
    jobs: jobs.sort((a, b) => rank(a.state) - rank(b.state) || a.name.localeCompare(b.name)),
  }))
  const failed = (group: CheckGroup) => group.jobs.some(entry => entry.state === 'failing')
  list.sort(
    (a, b) =>
      Number(failed(b)) - Number(failed(a)) ||
      Number(a.workflow === STATUSES) - Number(b.workflow === STATUSES) ||
      a.workflow.localeCompare(b.workflow),
  )
  const all = list.flatMap(group => group.jobs)
  const summary = ORDER.map(
    state => [state, all.filter(entry => entry.state === state).length] as const,
  )
    .filter(([, count]) => count > 0)
    .map(([state, count]) => `${count} ${state}`)
    .join(', ')
  return {
    groups: list,
    summary: summary === '' ? 'No checks' : summary,
    failing: all.filter(entry => entry.state === 'failing').length,
  }
}

/** The number of log lines that the Checks tab shows (FR-11). */
export const LOG_LINES = 200

const STAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z ?/
// The colour codes of a terminal: ESC [ ... m.
const COLOUR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]`, 'g')

/** The last lines of a log of GitHub Actions, with no time stamp and no colour code. */
export function logTail(text: string, lines = LOG_LINES): string[] {
  const all = text.split(/\r?\n/)
  if (all.at(-1) === '') all.pop()
  return all.slice(-lines).map(line => line.replace(STAMP, '').replace(COLOUR, ''))
}
