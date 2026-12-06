// The GitHub points of each account (NFR-6): the `rateLimit` field of each GraphQL answer gives
// the cost of the query and the points that remain. Kiln shows them, and its timers do not
// refresh when 100 points or less remain.
// https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api
import type { RateLimit } from '@kiln/github'

/** With this many points or less, the timers do not refresh (NFR-6). */
export const LOW_POINTS = 100

const HOUR = 60 * 60_000

interface Account {
  remaining: number
  resetAt: string
  /** The time and the cost of each query, oldest first. */
  costs: { at: number; cost: number }[]
}

export class PointsLedger {
  #accounts = new Map<string, Account>()

  /** Records one answer. A query with no `rateLimit` field changes nothing. */
  record(account: string, limit: RateLimit | null, at: number): void {
    if (limit === null) return
    const entry = this.#accounts.get(account) ?? { remaining: 0, resetAt: '', costs: [] }
    entry.remaining = limit.remaining
    entry.resetAt = limit.resetAt
    entry.costs = [...entry.costs.filter(cost => cost.at > at - HOUR), { at, cost: limit.cost }]
    this.#accounts.set(account, entry)
  }

  /** The points that remain, from the last answer, or null before the first one. */
  remaining(account: string): number | null {
    return this.#accounts.get(account)?.remaining ?? null
  }

  /** The points of the queries of the last hour. */
  usedInHour(account: string, now: number): number {
    const costs = this.#accounts.get(account)?.costs ?? []
    return costs.filter(cost => cost.at > now - HOUR).reduce((sum, cost) => sum + cost.cost, 0)
  }

  /** True when 100 points or less remain. */
  isLow(account: string): boolean {
    const remaining = this.remaining(account)
    return remaining !== null && remaining <= LOW_POINTS
  }
}
