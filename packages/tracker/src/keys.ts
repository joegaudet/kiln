// The keys of issues (Kiln Tracker PRD FR-37, DEC-11 and DEC-15). An issue has a permanent ID
// from the moment a client makes it, and everything inside Kiln points at that ID. The key, for
// example KLN-23, is the name that people say and type. Only the server gives keys, from the
// ledger of each team, so two offline clients never take the same number. A number is never
// used again: an old key stays an alias of its issue after a move or a rename of the team.
import { KeyProblem } from './enums.ts'

/** The form of a team key: a capital letter, then capital letters, digits or _ (as links.ts). */
export const PREFIX = /^[A-Z][A-Z0-9_]*$/

const KEY_TEXT = /^([A-Za-z][A-Za-z0-9_]*)-([1-9]\d*)$/

export interface ParsedKey {
  prefix: string
  number: number
}

/** The prefix and the number of a key, in any case. Null when the text is not a key. */
export function parseKey(text: string): ParsedKey | null {
  const match = KEY_TEXT.exec(text.trim())
  return match ? { prefix: match[1]!.toUpperCase(), number: Number(match[2]) } : null
}

export function formatKey(prefix: string, number: number): string {
  return `${prefix}-${number}`
}

/** The key that Kiln shows: KLN-new for an issue that has not synced (FR-9). */
export function displayKey(key: string | null, prefix: string): string {
  return key ?? `${prefix}-new`
}

/** The longest branch name that Kiln gives. */
const BRANCH_MAX = 60

/**
 * The branch name of an issue: the key in lower case, then the words of the title, for example
 * kln-14-story-stick-edits. The links of a pull request read the key from it (FR-15). An issue
 * with no key gets no branch name: it must sync first.
 */
export function branchName(key: string | null, title: string, max = BRANCH_MAX): string | null {
  if (key === null) return null
  let name = key.toLowerCase()
  const words = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
  for (const word of words) {
    if (name.length + 1 + word.length > max) break
    name += `-${word}`
  }
  return name
}

/** A refusal of the ledger carries the problem; else the result carries the value. */
export type KeyResult<T> = { ok: true; value: T } | { ok: false; problem: KeyProblem }

/** An issue that waits for its key: its ID, and the time a client made it. */
export interface IssueRef {
  id: string
  createdAt: number
}

export interface Assigned {
  issue: string
  key: string
  /** False when the issue had its key from an earlier sync. */
  fresh: boolean
}

/** What a key names: the issue, its key now, and whether the text was an old key. */
export interface Resolved {
  issue: string
  key: string
  alias: boolean
}

/**
 * The keys of a workspace. The server keeps it in Postgres (WI-12) and gives the next numbers of
 * a team in one transaction. `MemoryKeyLedger` is the reference: the tests of each ledger are
 * the same. A key ledger never frees a number.
 */
export interface KeyLedger {
  /** Gives a team its key. */
  createTeam(team: string, prefix: string): Promise<KeyResult<string>>
  /** Changes the key of a team. Each old prefix stays with the team as an alias. */
  renameTeam(team: string, prefix: string): Promise<KeyResult<string>>
  /** Gives each issue with no key the next number of the team, in order of `createdAt`, then ID. */
  assign(team: string, issues: readonly IssueRef[]): Promise<KeyResult<Assigned[]>>
  /** Gives an issue a key in another team. Its old keys stay aliases. */
  move(issue: string, team: string): Promise<KeyResult<string>>
  /** Adds an old key of an import (Linear, Jira, GitHub Issues) to an issue. */
  addAlias(alias: string, issue: string): Promise<KeyResult<string>>
  /** The key of an issue now, or null before its first sync. */
  keyOf(issue: string): Promise<string | null>
  /** Each other key that names the issue, in order. Offline search reads them (FR-27). */
  aliasesOf(issue: string): Promise<string[]>
  /** The issue that a key or an old key names, or null. */
  resolve(text: string): Promise<Resolved | null>
  /** Each team prefix, now and before, for the links of a pull request (FR-15). */
  prefixes(): Promise<string[]>
}

interface TeamKeys {
  prefix: string
  old: string[]
  next: number
  /** Each number that the team gave, and its issue. */
  numbers: Map<number, string>
}

const ok = <T>(value: T): KeyResult<T> => ({ ok: true, value })
const refuse = <T>(problem: KeyProblem): KeyResult<T> => ({ ok: false, problem })
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** The key ledger in memory: the reference of the rules (FR-37). */
export class MemoryKeyLedger implements KeyLedger {
  readonly #teams = new Map<string, TeamKeys>()
  /** The team and the number of each issue now. */
  readonly #current = new Map<string, { team: string; number: number }>()
  /** Each number that each issue had, by team: a move back gives the same number again. */
  readonly #held = new Map<string, Map<string, number>>()
  /** The old keys of imports. */
  readonly #aliases = new Map<string, string>()

  async createTeam(team: string, prefix: string): Promise<KeyResult<string>> {
    if (!PREFIX.test(prefix)) return refuse(KeyProblem.BadPrefix)
    if (this.#teams.has(team)) return refuse(KeyProblem.TeamExists)
    if (this.#prefixTaken(prefix, null)) return refuse(KeyProblem.PrefixInUse)
    this.#teams.set(team, { prefix, old: [], next: 1, numbers: new Map() })
    return ok(prefix)
  }

  async renameTeam(team: string, prefix: string): Promise<KeyResult<string>> {
    if (!PREFIX.test(prefix)) return refuse(KeyProblem.BadPrefix)
    const keys = this.#teams.get(team)
    if (!keys) return refuse(KeyProblem.UnknownTeam)
    if (prefix === keys.prefix) return ok(prefix)
    if (this.#prefixTaken(prefix, team)) return refuse(KeyProblem.PrefixInUse)
    keys.old = [...keys.old.filter(old => old !== prefix), keys.prefix]
    keys.prefix = prefix
    return ok(prefix)
  }

  async assign(team: string, issues: readonly IssueRef[]): Promise<KeyResult<Assigned[]>> {
    const keys = this.#teams.get(team)
    if (!keys) return refuse(KeyProblem.UnknownTeam)
    const seen = new Set<string>()
    const ordered = [...issues]
      .sort((a, b) => a.createdAt - b.createdAt || byText(a.id, b.id))
      .filter(issue => !seen.has(issue.id) && seen.add(issue.id))
    const assigned: Assigned[] = []
    for (const { id } of ordered) {
      const key = this.#keyNow(id)
      if (key !== null) {
        assigned.push({ issue: id, key, fresh: false })
        continue
      }
      const number = keys.next
      keys.next += 1
      this.#give(id, team, number)
      assigned.push({ issue: id, key: formatKey(keys.prefix, number), fresh: true })
    }
    return ok(assigned)
  }

  async move(issue: string, team: string): Promise<KeyResult<string>> {
    const now = this.#current.get(issue)
    if (!now) return refuse(KeyProblem.UnknownIssue)
    const keys = this.#teams.get(team)
    if (!keys) return refuse(KeyProblem.UnknownTeam)
    if (now.team !== team) {
      const before = this.#held.get(issue)?.get(team)
      if (before === undefined) {
        this.#give(issue, team, keys.next)
        keys.next += 1
      } else this.#current.set(issue, { team, number: before })
    }
    return ok(this.#keyNow(issue) as string)
  }

  async addAlias(alias: string, issue: string): Promise<KeyResult<string>> {
    if (!this.#current.has(issue)) return refuse(KeyProblem.UnknownIssue)
    const text = normalizeKey(alias)
    const parsed = parseKey(text)
    if (parsed && this.#teamOfPrefix(parsed.prefix)) return refuse(KeyProblem.AliasTaken)
    const owner = this.#aliases.get(text)
    if (owner !== undefined && owner !== issue) return refuse(KeyProblem.AliasTaken)
    this.#aliases.set(text, issue)
    return ok(text)
  }

  async keyOf(issue: string): Promise<string | null> {
    return this.#keyNow(issue)
  }

  async aliasesOf(issue: string): Promise<string[]> {
    const now = this.#keyNow(issue)
    const keys = new Set<string>()
    for (const [team, number] of this.#held.get(issue) ?? []) {
      const teamKeys = this.#teams.get(team)
      if (!teamKeys) continue
      for (const prefix of [teamKeys.prefix, ...teamKeys.old]) keys.add(formatKey(prefix, number))
    }
    for (const [alias, owner] of this.#aliases) if (owner === issue) keys.add(alias)
    if (now !== null) keys.delete(now)
    return [...keys].sort(byText)
  }

  async resolve(text: string): Promise<Resolved | null> {
    const normal = normalizeKey(text)
    const parsed = parseKey(normal)
    const team = parsed ? this.#teamOfPrefix(parsed.prefix) : null
    const issue =
      team && parsed ? this.#teams.get(team)?.numbers.get(parsed.number) : this.#aliases.get(normal)
    if (issue === undefined) return null
    const key = this.#keyNow(issue) as string
    return { issue, key, alias: key !== normal }
  }

  async prefixes(): Promise<string[]> {
    return [...this.#teams.values()].flatMap(keys => [keys.prefix, ...keys.old]).sort(byText)
  }

  #give(issue: string, team: string, number: number) {
    this.#teams.get(team)?.numbers.set(number, issue)
    this.#current.set(issue, { team, number })
    const held = this.#held.get(issue) ?? new Map<string, number>()
    held.set(team, number)
    this.#held.set(issue, held)
  }

  #keyNow(issue: string): string | null {
    const now = this.#current.get(issue)
    const keys = now && this.#teams.get(now.team)
    return now && keys ? formatKey(keys.prefix, now.number) : null
  }

  #teamOfPrefix(prefix: string): string | null {
    for (const [team, keys] of this.#teams)
      if (keys.prefix === prefix || keys.old.includes(prefix)) return team
    return null
  }

  /** True when another team has the prefix now or had it, or an old key of an import uses it. */
  #prefixTaken(prefix: string, team: string | null): boolean {
    const owner = this.#teamOfPrefix(prefix)
    if (owner !== null && owner !== team) return true
    for (const alias of this.#aliases.keys()) if (parseKey(alias)?.prefix === prefix) return true
    return false
  }
}

/** A key in capitals; any other old key (owner/repo#12) as it is, with no space around it. */
export function normalizeKey(text: string): string {
  const parsed = parseKey(text)
  return parsed ? formatKey(parsed.prefix, parsed.number) : text.trim()
}
