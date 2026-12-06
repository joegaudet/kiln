// The reads of the PR frame: one GraphQL query for the pull request (NFR-6), and REST for the
// patches and the log of a job (packages/github/src/rest.ts has the documentation of each call).
import {
  GitHubError,
  PR_QUERY,
  PrAnswerValue,
  REST,
  readValue,
  type CommitAnswer,
  type DiffEntry,
  type GraphQLAnswer,
  type Method,
  type RateLimit,
  type RestAnswer,
  type RestOptions,
} from '@kiln/github'
import { logTail } from './checks.ts'
import { fromPrNode, type PrFrame } from './model.ts'

/** One GraphQL call. The call stops when the signal aborts (rebuild FR-9). */
export type GraphQLPort = (
  query: string,
  variables: Record<string, unknown>,
  signal?: AbortSignal,
) => Promise<GraphQLAnswer<unknown>>

export type RestPort = (
  method: Method,
  path: string,
  options: RestOptions,
) => Promise<RestAnswer<unknown>>

/** The account cannot read the pull request, or it does not exist (FR-9). */
export class CannotRead extends Error {
  override name = 'CannotRead'
}

const split = (repo: string) => {
  const [owner = '', name = ''] = repo.split('/')
  return { owner, name }
}

/** Reads one pull request with one query. */
export async function loadPr(
  graphql: GraphQLPort,
  repo: string,
  number: number,
  options: { heads?: Map<string, number>; behindBy?: number | null; signal?: AbortSignal } = {},
): Promise<{ frame: PrFrame; rateLimit: RateLimit | null }> {
  let answer: GraphQLAnswer<unknown>
  try {
    answer = await graphql(PR_QUERY, { ...split(repo), number }, options.signal)
  } catch (error) {
    if (error instanceof GitHubError && error.type === 'NOT_FOUND')
      throw new CannotRead(error.message)
    throw error
  }
  const { value: data, dropped } = readValue(PrAnswerValue, answer.data)
  const node = data.repository?.pullRequest
  if (!node) throw new CannotRead(`GitHub gave no pull request ${repo}#${number}.`)
  const frame = fromPrNode(node, data.viewer.login, options.heads, options.behindBy ?? null)
  return { frame: { ...frame, unreadable: dropped.length }, rateLimit: answer.rateLimit }
}

/** The notice of the parts of a pull request that Kiln cannot read, or null (FR-8). */
export function unreadableText(count: number): string | null {
  if (count === 0) return null
  return `Kiln could not read ${count} ${count === 1 ? 'part' : 'parts'} of this pull request.`
}

/** GitHub lists 3,000 files of a pull request at most, 100 on a page. */
const MAX_PAGES = 30

/** The files of a pull request with their patches. */
export async function loadPullFiles(
  rest: RestPort,
  repo: string,
  number: number,
): Promise<DiffEntry[]> {
  const { owner, name } = split(repo)
  const files: DiffEntry[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const answer = await rest(
      REST.pullFiles.method,
      REST.pullFiles.path(owner, name, number, page),
      {},
    )
    const entries = answer.data as DiffEntry[]
    files.push(...entries)
    if (entries.length < 100) break
  }
  return files
}

/** The files of one commit with their patches: Files changed at that commit (FR-11). */
export async function loadCommitFiles(
  rest: RestPort,
  repo: string,
  sha: string,
): Promise<DiffEntry[]> {
  const { owner, name } = split(repo)
  const answer = await rest(REST.commit.method, REST.commit.path(owner, name, sha), {})
  return (answer.data as CommitAnswer).files ?? []
}

/** The last 200 lines of the log of a job. Only the desktop can read the file of the log. */
export async function loadJobLog(rest: RestPort, repo: string, jobId: number): Promise<string[]> {
  const { owner, name } = split(repo)
  const answer = await rest(REST.jobLog.method, REST.jobLog.path(owner, name, jobId), {
    media: 'raw',
  })
  return logTail(String(answer.data))
}
