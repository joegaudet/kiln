// The Host interface: each call of the app outside the page goes through it (DEC-13, ADR-0002).
// DesktopHost calls the Electron main process, WebHost calls GitHub from the browser, and
// FakeHost answers tests. WI-1 has the capabilities, the accounts, GitHub and the restack;
// the later work items add the documents (WI-5) and Claude (WI-7).
import type { GraphQLAnswer, Method, RestAnswer, RestOptions } from '@kiln/github'

export interface Capabilities {
  build: 'desktop' | 'pwa'
  /** gh: the accounts of `gh auth status` (FR-2). app: the sign-in of the Kiln GitHub App (FR-3). */
  accounts: 'gh' | 'app'
  restack: boolean
  claude: boolean
  mcp: boolean
  documents: 'kiln-doc' | 'srcdoc'
  /** Where a feature that this host does not have works. */
  whereItWorks: string
}

export interface Account {
  login: string
  source: 'gh' | 'app'
}

export interface GitHubPort {
  graphql<T = unknown>(
    query: string,
    variables: Record<string, unknown>,
    account: string,
  ): Promise<GraphQLAnswer<T>>
  rest<T = unknown>(
    method: Method,
    path: string,
    options: RestOptions,
    account: string,
  ): Promise<RestAnswer<T>>
}

/** A restack, a merge or a collapse (the entity OPERATION of the plan). */
export interface Operation {
  id: string
  kind: 'restack' | 'merge' | 'collapse'
  state: 'running' | 'done' | 'failed'
}

export interface OperationsPort {
  /** Only on the desktop. The PWA host throws Unsupported, and the app never calls it there. */
  restack(repo: string, stack: number): Promise<Operation>
}

export interface Host {
  capabilities(): Capabilities
  accounts: { list(): Promise<Account[]> }
  github: GitHubPort
  operations: OperationsPort
}

/** A call that this host cannot do. */
export class Unsupported extends Error {
  override name = 'Unsupported'
}

export const DESKTOP: Capabilities = Object.freeze({
  build: 'desktop',
  accounts: 'gh',
  restack: true,
  claude: true,
  mcp: true,
  documents: 'kiln-doc',
  whereItWorks: 'the Kiln desktop app',
})

export const PWA: Capabilities = Object.freeze({
  build: 'pwa',
  accounts: 'app',
  restack: false,
  claude: false,
  mcp: false,
  documents: 'srcdoc',
  whereItWorks: 'the Kiln desktop app',
})

const FEATURE_NAMES = {
  claude: 'The Claude panel',
  restack: 'Restack',
  mcp: 'The MCP endpoint',
} as const

/** The text in the place of a feature that the host does not have, or null (FR-1). */
export function unavailableNote(
  feature: keyof typeof FEATURE_NAMES,
  capabilities: Capabilities,
): string | null {
  if (capabilities[feature]) return null
  return `${FEATURE_NAMES[feature]} works in ${capabilities.whereItWorks}`
}
