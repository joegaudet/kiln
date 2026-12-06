// The polish signal: the fifth signal of a pull request (FR-14 and FR-15 of the ladders and
// insights PRD). It shows the health of the last polish round, and Due when the branch has
// commits after that round. The compare call of GitHub finds the commits. A branch that moved
// onto a new base shows no due: the restack signal shows the restack.
import { REST, type CompareAnswer, type Method, type Read, type RestAnswer } from '@kiln/github'
import type { Group } from './groups.ts'
import { loadLadders, type Ladder, type LaddersCache } from './ladders.ts'
import type { GraphQLCall } from './load.ts'
import type { PullRequest } from './model.ts'

type PolishValue = 'none' | 'ok' | 'due'

/** The polish signal of a pull request. The word is next to its icon (NFR-7 of the Kiln plan). */
export class PolishSignal {
  static None = new PolishSignal('none', null, 0)

  readonly value: PolishValue
  /** The health after the last round, or null when the rung has none. */
  readonly health: number | null
  readonly rounds: number

  // No parameter property: the scripts load this file with the type stripping of Node.
  constructor(value: PolishValue, health: number | null, rounds: number) {
    this.value = value
    this.health = health
    this.rounds = rounds
  }

  /** For example "Polish 81", "Polish 74, due" or "No rounds". */
  get word(): string {
    if (this.value === 'none') return 'No rounds'
    const polish = this.health === null ? 'Polish' : `Polish ${this.health}`
    return this.value === 'due' ? `${polish}, due` : polish
  }

  /** The count of rounds, for the accessible name: "2 rounds". */
  get roundsText(): string {
    return `${this.rounds} ${this.rounds === 1 ? 'round' : 'rounds'}`
  }
}

/** Where the head of the pull request is from the head of the last round. */
export type CompareStatus = CompareAnswer['status']

type LadderLike = Pick<Read<Ladder>, 'rungs'>

/**
 * The polish signal of a ladder. `compare` is the status of the compare call from the head of the
 * last round to the head of the pull request, or null when the call failed. Only "ahead" is due:
 * "diverged" is a branch that moved onto a new base.
 * shortcut: a rebase with new commits is also "diverged", so it shows no due; compare the patch
 * IDs when the owners ask for it.
 */
export function polishOf(ladder: LadderLike | null, compare: CompareStatus | null): PolishSignal {
  const last = ladder?.rungs.at(-1)
  if (ladder === null || last === undefined) return PolishSignal.None
  const health = last.health.findLast(h => h !== null) ?? null
  return new PolishSignal(compare === 'ahead' ? 'due' : 'ok', health, ladder.rungs.length)
}

export type RestCall = (
  method: Method,
  path: string,
  options: Record<string, never>,
) => Promise<RestAnswer<unknown>>

/**
 * The status of each compare call of this session. Two commits never change, so the status of a
 * pair never changes. Memory only (NFR-6). A failed call is not kept, so the next read tries again.
 */
export class CompareCache {
  #byPair = new Map<string, CompareStatus>()

  get(key: string): CompareStatus | undefined {
    return this.#byPair.get(key)
  }

  put(key: string, status: CompareStatus): void {
    this.#byPair.set(key, status)
  }

  clear(): void {
    this.#byPair.clear()
  }
}

async function compareOf(
  rest: RestCall,
  pr: PullRequest,
  base: string,
  cache: CompareCache,
): Promise<CompareStatus | null> {
  const key = `${pr.repo}:${base}...${pr.headOid}`
  const known = cache.get(key)
  if (known !== undefined) return known
  const [owner = '', repo = ''] = pr.repo.split('/')
  try {
    const answer = await rest(
      REST.compare.method,
      REST.compare.path(owner, repo, base, pr.headOid),
      {},
    )
    const status = (answer.data as CompareAnswer).status
    cache.put(key, status)
    return status
  } catch {
    return null
  }
}

/**
 * The polish signal of each pull request, by node id: the ladders query of loadLadders, then one
 * compare call for each pull request with a ladder. A failed ladders query gives No rounds, and
 * a failed compare call gives the health with no due (FR-15).
 */
export async function loadPolish(
  graphql: GraphQLCall,
  rest: RestCall,
  prs: readonly PullRequest[],
  ladders: LaddersCache,
  compares: CompareCache,
  folderOf?: (repo: string) => string,
): Promise<Map<string, PolishSignal>> {
  let found = new Map<string, Read<Ladder> | null>()
  try {
    found = await loadLadders(graphql, prs, ladders, folderOf)
  } catch {
    // FR-13: a failed read shows no ladder and no error.
  }
  const signals = await Promise.all(
    prs.map(async pr => {
      const ladder = found.get(pr.id) ?? null
      const last = ladder?.rungs.at(-1)
      if (last === undefined) return [pr.id, PolishSignal.None] as const
      return [pr.id, polishOf(ladder, await compareOf(rest, pr, last.head, compares))] as const
    }),
  )
  return new Map(signals)
}

/** The groups with the polish signal of each member. A member with no entry gets No rounds. */
export function withPolish(groups: Group[], polish: Map<string, PolishSignal>): Group[] {
  return groups.map(group => ({
    ...group,
    members: group.members.map(member => ({
      ...member,
      signals: { ...member.signals, polish: polish.get(member.pr.id) ?? PolishSignal.None },
    })),
  }))
}
