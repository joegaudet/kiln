// The polish ladder of each pull request (FR-13, NFR-5 and NFR-6 of the ladders and insights PRD).
// Kiln reads tree.json at the head commit of each pull request of a stack, with one ladders
// query, and finds the ladder of the branch in its artifacts. A head commit never changes, so the
// cache keeps each read for the session, in memory only.
import {
  defineValue,
  entries,
  httpsUrl,
  laddersQuery,
  list,
  nodes,
  num,
  one,
  orMissing,
  orNull,
  readLadders,
  readValue,
  text,
  type LadderItem,
  type Read,
} from '@kiln/github'
import type { GraphQLCall } from './load.ts'
import type { PullRequest } from './model.ts'

/**
 * One polish round. Only the fields that Kiln reads: the shape is Rung of
 * packages/cli/src/tree/core.ts of skillsaw.
 */
export interface Rung {
  round: number
  rounds: number | undefined
  date: string
  author: string
  /** The claude.ai link of the report, or the page key of the report page. */
  url: string
  /** The short SHA of the head after the round. */
  head: string
  /** The health before and after the round. */
  health: (number | null)[]
  /** The count of the open findings by severity. */
  open: Record<string, number>
}

/** The rungs of one branch: Ladder of packages/cli/src/tree/core.ts of skillsaw. */
export interface Ladder {
  title: string
  branch: string
  pr: number | undefined
  prUrl: string | undefined
  state: string
  rungs: Rung[]
}

const RungValue = defineValue<Rung>('rung', {
  round: num(),
  rounds: orMissing(num()),
  date: text(),
  author: text(),
  url: text(),
  head: text(),
  health: list(orNull(num())),
  open: entries(num()),
})

const LadderValue = defineValue<Ladder>('ladder', {
  title: text(),
  branch: text(),
  pr: orMissing(num()),
  prUrl: orMissing(httpsUrl()),
  state: text(),
  rungs: nodes(one(RungValue)),
})

/** The ladders of tree.json. Kiln drops a bad ladder or a bad rung, and reads the others. */
export const TreeLaddersValue = defineValue<{ artifacts: Record<string, Ladder> | undefined }>(
  'tree-ladders',
  { artifacts: orMissing(entries(one(LadderValue))) },
)

/**
 * The ladder of a branch in the text of tree.json, or null. A file that is not a tree gives null,
 * not an error (FR-13). With two ladders of one branch, the open one wins.
 */
export function ladderOf(tree: string | null, branch: string): Read<Ladder> | null {
  if (tree === null) return null
  let artifacts: Read<Record<string, Ladder>> | undefined
  try {
    artifacts = readValue(TreeLaddersValue, JSON.parse(tree)).value.artifacts
  } catch {
    return null
  }
  const ladders = Object.values(artifacts ?? {}).filter(l => l.branch === branch)
  return ladders.find(l => l.state === 'open') ?? ladders[0] ?? null
}

const DEFAULT_FOLDER = 'docs'

/** The ladder of each head commit that Kiln read in this session. Memory only (NFR-6). */
export class LaddersCache {
  #byHead = new Map<string, Read<Ladder> | null>()

  static key(pr: PullRequest): string {
    return `${pr.repo}@${pr.headOid}`
  }

  has(pr: PullRequest): boolean {
    return this.#byHead.has(LaddersCache.key(pr))
  }

  get(pr: PullRequest): Read<Ladder> | null {
    return this.#byHead.get(LaddersCache.key(pr)) ?? null
  }

  put(pr: PullRequest, ladder: Read<Ladder> | null): void {
    this.#byHead.set(LaddersCache.key(pr), ladder)
  }

  clear(): void {
    this.#byHead.clear()
  }
}

/**
 * The ladder of each pull request of one stack, by node id: one ladders query for the heads that
 * the cache does not have, and no query when it has each one (NFR-5). A fork gives null, because
 * its head commit is not in the repo of the base. A failed query throws, and the cache keeps
 * nothing of it.
 */
export async function loadLadders(
  graphql: GraphQLCall,
  prs: readonly PullRequest[],
  cache: LaddersCache,
  folderOf: (repo: string) => string = () => DEFAULT_FOLDER,
): Promise<Map<string, Read<Ladder> | null>> {
  const due = prs.filter(pr => !pr.isCrossRepository && !cache.has(pr))
  if (due.length > 0) {
    const items: LadderItem[] = due.map(pr => {
      const [owner = '', repo = ''] = pr.repo.split('/')
      return { key: pr.id, owner, repo, oid: pr.headOid, folder: folderOf(pr.repo) }
    })
    const { query, variables } = laddersQuery(items)
    const answer = await graphql(query, variables)
    const trees = readLadders(items, answer.data as Parameters<typeof readLadders>[1])
    for (const pr of due) {
      const file = trees.get(pr.id) ?? null
      // A cut file is not valid JSON, so it has no ladder.
      cache.put(pr, file === null || file.truncated ? null : ladderOf(file.text, pr.head))
    }
  }
  return new Map(prs.map(pr => [pr.id, pr.isCrossRepository ? null : cache.get(pr)]))
}
