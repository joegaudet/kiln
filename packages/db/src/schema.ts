// The tables of the Kiln server, as Kysely types. The migrations make them (migrations.ts).
import type { Generated } from 'kysely'

/** One row for each workspace: the key ledger locks it to change the prefixes and the aliases. */
export interface KeyWorkspacesTable {
  workspace: string
}

/** The key of each team now, and its next number (FR-37). */
export interface KeyTeamsTable {
  workspace: string
  team: string
  prefix: string
  next: Generated<number>
}

/** Each prefix of each team, now and before. A prefix belongs to one team for ever. */
export interface KeyPrefixesTable {
  workspace: string
  prefix: string
  team: string
}

/** Each number that a team gave, and its issue. A number is never used again. */
export interface KeyNumbersTable {
  workspace: string
  team: string
  number: number
  issue: string
}

/** The team and the number of each issue now. */
export interface KeyIssuesTable {
  workspace: string
  issue: string
  team: string
  number: number
}

/** The old keys of imports (Linear, Jira, GitHub Issues), with the prefix of a key. */
export interface KeyAliasesTable {
  workspace: string
  alias: string
  issue: string
  prefix: string | null
}

export interface KilnTables {
  key_workspaces: KeyWorkspacesTable
  key_teams: KeyTeamsTable
  key_prefixes: KeyPrefixesTable
  key_numbers: KeyNumbersTable
  key_issues: KeyIssuesTable
  key_aliases: KeyAliasesTable
}
