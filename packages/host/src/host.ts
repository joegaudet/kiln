// The Host interface: each call of the app outside the page goes through it (DEC-13, ADR-0002).
// DesktopHost calls the Electron main process, WebHost calls GitHub from the browser, and
// FakeHost answers tests. WI-1 has the capabilities, the accounts, GitHub and the restack;
// the later work items add the documents (WI-5) and Claude (WI-7).
import type { CallOptions, GraphQLAnswer, Method, RestAnswer, RestOptions } from '@kiln/github'

export interface Capabilities {
  build: 'desktop' | 'pwa'
  /** gh: the accounts of `gh auth status` (FR-2). app: the sign-in of the Kiln GitHub App (FR-3). */
  accounts: 'gh' | 'app'
  restack: boolean
  claude: boolean
  mcp: boolean
  /**
   * The log of a job of GitHub Actions (FR-11). Its endpoint answers 302 to another host, and the
   * connect-src of the PWA allows only api.github.com and the server: the PWA links to GitHub.
   */
  jobLogs: boolean
  documents: 'kiln-doc' | 'srcdoc'
  /** Where a feature that this host does not have works. */
  whereItWorks: string
}

export interface Account {
  login: string
  source: 'gh' | 'app'
}

export interface GitHubPort {
  /** One GraphQL call. It stops when the signal of `options` aborts (rebuild FR-9). */
  graphql<T = unknown>(
    query: string,
    variables: Record<string, unknown>,
    account: string,
    options?: CallOptions,
  ): Promise<GraphQLAnswer<T>>
  rest<T = unknown>(
    method: Method,
    path: string,
    options: RestOptions,
    account: string,
  ): Promise<RestAnswer<T>>
}

/** The code that the user enters on GitHub, in the device flow of the desktop (FR-2, DEC-25). */
export interface DeviceCode {
  userCode: string
  /** A page of github.com. The page opens it in the browser of the system. */
  verificationUri: string
  expiresAt: string
}

/**
 * The sign-in with the Kiln GitHub App on the desktop, by the device flow (FR-2, DEC-25). The
 * main process keeps the device code and the tokens; the page gets the user code and the login.
 */
export interface DeviceSignInPort {
  start(): Promise<DeviceCode>
  /** Waits until the user approves the app on GitHub. */
  wait(): Promise<Account>
  cancel(): Promise<void>
  /** Deletes the tokens of an account of the app. An account of gh stays in gh. */
  signOut(account: string): Promise<void>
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

/**
 * A PR environment of Railway, as the worker sends it (worker/src/railway.ts). The status is the
 * wire string of `DeploymentStatus` of Railway, or null with no deploy.
 */
export interface RailwayEnvironment {
  pr: { number: number | null; repo: string | null; branch: string | null }
  status: string | null
  url: string | null
  /** The page of the deployment and its logs in the Railway dashboard. */
  logsUrl: string | null
}

/**
 * The PR environments of a Railway project. It is off until the user sets a project ID and a
 * Railway token. The browser cannot call Railway (CORS), so the server calls it.
 */
export interface RailwayPort {
  /** The project ID, or null when Railway is off. The token never comes back to the page. */
  settings(): Promise<{ projectId: string } | null>
  /** Keeps the project and seals the token. Null turns Railway off and deletes the token. */
  configure(settings: { projectId: string; token: string } | null): Promise<void>
  /** The PR environments of the project, or null when Railway is off. */
  environments(): Promise<RailwayEnvironment[] | null>
}

export interface Host {
  capabilities(): Capabilities
  accounts: { list(): Promise<Account[]> }
  github: GitHubPort
  operations: OperationsPort
  /** Only on the desktop: the PWA signs in with the web flow (FR-3). */
  deviceSignIn?: DeviceSignInPort
  /**
   * The page of the Kiln GitHub App, where the user installs it on a repo (FR-9). Only the PWA
   * has it: its account sees only the repos of the app. Null when the server does not answer.
   */
  installUrl?(): Promise<string | null>
  /** Only the PWA: the PR environments of Railway. */
  railway?: RailwayPort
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
  jobLogs: true,
  documents: 'kiln-doc',
  whereItWorks: 'the Kiln desktop app',
})

export const PWA: Capabilities = Object.freeze({
  build: 'pwa',
  accounts: 'app',
  restack: false,
  claude: false,
  mcp: false,
  jobLogs: false,
  documents: 'srcdoc',
  whereItWorks: 'the Kiln desktop app',
})

/**
 * True when a link of the page opens in a browser. The desktop app opens only https links to
 * github.com, in the browser of the system (NFR-1, item 15 of the Electron security checklist:
 * https://github.com/electron/electron/blob/v45.6.1/docs/tutorial/security.md). The PWA opens each
 * https link in a new tab. desktop/src/window.ts uses this rule for the main process.
 */
export function opensUrl(capabilities: Capabilities, url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    return capabilities.build === 'pwa' || parsed.hostname === 'github.com'
  } catch {
    return false
  }
}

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
