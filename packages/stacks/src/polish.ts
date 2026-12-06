// The polish ladder of a pull request (FR-14 and FR-15 of the ladders and insights PRD): the
// health of each rung, and the mark Stale or Restacked. The compare call of GitHub finds the
// commits after the last round. A stale ladder has a due round. A branch that moved onto a new
// base is restacked, and has no due round.
import { REST, type CompareAnswer, type Method, type Read, type RestAnswer } from '@kiln/github'
import type { Group } from './groups.ts'
import { loadLadders, type Ladder, type LaddersCache } from './ladders.ts'
import type { GraphQLCall } from './load.ts'
import type { PullRequest } from './model.ts'

type PolishValue = 'none' | 'ok' | 'stale' | 'restacked'

/** The polish ladder of a pull request: the signal word, and the parts of the ladder strip. */
export class PolishSignal {
  static None = new PolishSignal('none', [], null)

  readonly value: PolishValue
  /** The health after each round, first round first. Null when a rung has no health. */
  readonly healths: readonly (number | null)[]
  /** The health before the first round, for a ladder of one rung only. */
  readonly before: number | null

  // No parameter property: the scripts load this file with the type stripping of Node.
  constructor(value: PolishValue, healths: readonly (number | null)[], before: number | null) {
    this.value = value
    this.healths = healths
    this.before = before
  }

  /** The health after the last round, or null when the rung has none. */
  get health(): number | null {
    return this.healths.at(-1) ?? null
  }

  get rounds(): number {
    return this.healths.length
  }

  /** For example "Polish 81", "Polish 74, due" or "No rounds". */
  get word(): string {
    if (this.value === 'none') return 'No rounds'
    const polish = this.health === null ? 'Polish' : `Polish ${this.health}`
    return this.due ? `${polish}, due` : polish
  }

  /** The mark of the ladder strip: Stale, Restacked, or null (FR-15). */
  get mark(): 'Stale' | 'Restacked' | null {
    if (this.value === 'stale') return 'Stale'
    return this.value === 'restacked' ? 'Restacked' : null
  }

  /** True when the branch has commits after its last round: the strip shows a due round. */
  get due(): boolean {
    return this.value === 'stale'
  }

  /**
   * The health of the first and the last round, for example "72 → 81" (FR-14). A ladder of one
   * rung gives the health before and after its round, as the design canvas does.
   */
  get healthText(): string {
    const from = this.rounds === 1 ? this.before : (this.healths[0] ?? null)
    const to = this.health
    if (to === null) return ''
    return from === null ? `${to}` : `${from} → ${to}`
  }

  /** The count of rounds, for the accessible name: "2 rounds". */
  get roundsText(): string {
    return `${this.rounds} ${this.rounds === 1 ? 'round' : 'rounds'}`
  }
}

/** Where the head of the pull request is from the head of the last round. */
export type CompareStatus = CompareAnswer['status']

type LadderLike = Pick<Read<Ladder>, 'rungs'>

/** The value of each compare status. Another status, or a failed call, gives no mark. */
const VALUES: Partial<Record<CompareStatus, PolishValue>> = {
  ahead: 'stale',
  diverged: 'restacked',
}

/**
 * The polish signal of a ladder. `compare` is the status of the compare call from the head of the
 * last round to the head of the pull request, or null when the call failed. "ahead" is stale and
 * due. "diverged" is a branch that moved onto a new base: restacked, with no due.
 * shortcut: a rebase with new commits is also "diverged", so it shows no due; compare the patch
 * IDs when the owners ask for it.
 */
export function polishOf(ladder: LadderLike | null, compare: CompareStatus | null): PolishSignal {
  const rungs = ladder?.rungs ?? []
  if (rungs.length === 0) return PolishSignal.None
  const healths = rungs.map(rung => rung.health.findLast(h => h !== null) ?? null)
  const first = rungs[0]!.health
  const before = first.length > 1 ? (first[0] ?? null) : null
  const value = (compare === null ? undefined : VALUES[compare]) ?? 'ok'
  return new PolishSignal(value, healths, before)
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
