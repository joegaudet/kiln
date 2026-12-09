// WebHost: the host of the PWA (DEC-13, ADR-0002). It calls api.github.com from the browser with
// the user token of the sign-in (FR-3). The PWA has one account for each sign-in, and no restack,
// no Claude panel and no MCP endpoint (FR-1).
import { createGitHubClient, GitHubError, type GitHubClient, GitHubErrorKind } from '@kiln/github'
import {
  PWA,
  Unsupported,
  type Account,
  type Capabilities,
  type Host,
  type RailwayEnvironment,
  type RailwayPort,
} from '@kiln/host'
import { checkServer, serverUrl } from './server.ts'
import type { TokenStore } from './token-store.ts'

/** What WebHost reads from the sign-in: the SignIn machine in the app. */
export interface WebSession {
  readonly token: string | null
  readonly login: string | null
  /** The URL of the server of the sign-in. */
  readonly server?: string
}

export class WebHost implements Host {
  readonly #session: WebSession
  readonly #client: GitHubClient
  readonly #fetch: typeof globalThis.fetch
  #installUrl: Promise<string | null> | null = null

  readonly railway?: RailwayPort

  /** With `railway`, a store of its own, the PWA can show the PR environments of Railway. */
  constructor(session: WebSession, fetch: typeof globalThis.fetch, railway?: TokenStore) {
    this.#session = session
    this.#fetch = fetch
    this.#client = createGitHubClient({ fetch, token: () => session.token ?? '' })
    if (railway) this.railway = this.#railway(railway)
  }

  /** The project ID and the token are sealed together, so the token is never in plain text. */
  #railway(store: TokenStore): RailwayPort {
    const open = async () => {
      const text = await store.open()
      return text === null ? null : (JSON.parse(text) as { projectId: string; token: string })
    }
    return {
      settings: async () => {
        const settings = await open()
        return settings && { projectId: settings.projectId }
      },
      configure: settings =>
        settings === null ? store.clear() : store.seal(JSON.stringify(settings)),
      environments: async () => {
        const settings = await open()
        const server = this.#session.server
        if (settings === null || server === undefined) return null
        const response = await this.#fetch(`${serverUrl(server)}/railway/environments`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${settings.token}`,
          },
          body: JSON.stringify({ projectId: settings.projectId }),
        })
        const body = (await response.json().catch(() => null)) as {
          environments?: RailwayEnvironment[]
          error?: string
        } | null
        if (!response.ok || !body?.environments)
          throw new Error(body?.error ?? `The server answered HTTP ${response.status}`)
        return body.environments
      },
    }
  }

  /**
   * The public page of the app, from its slug in GET /health of the server. The page has the
   * Install button. In the example \`integration\` of @octokit/openapi 24.0.0, the slug
   * \`octoapp\` has the page https://github.com/apps/octoapp. A failed read is read again later.
   */
  installUrl(): Promise<string | null> {
    const server = this.#session.server
    if (server === undefined) return Promise.resolve(null)
    this.#installUrl ??= checkServer(server, this.#fetch).then(
      health => `https://github.com/apps/${encodeURIComponent(health.app.slug)}`,
      () => {
        this.#installUrl = null
        return null
      },
    )
    return this.#installUrl
  }

  capabilities(): Capabilities {
    return PWA
  }

  accounts = {
    list: async (): Promise<Account[]> => {
      const { login, token } = this.#session
      return login === null || token === null ? [] : [{ login, source: 'app' }]
    },
  }

  github: Host['github'] = {
    graphql: async (query, variables, account, options) => {
      this.#check(account)
      return this.#client.graphql(query, variables, options)
    },
    rest: async (method, path, options, account) => {
      this.#check(account)
      return this.#client.rest(method, path, options)
    },
  }

  operations: Host['operations'] = {
    restack: () => Promise.reject(new Unsupported('Restack works in the Kiln desktop app')),
  }

  /** A call needs the sign-in, and only for its account. */
  #check(account: string): void {
    const { login, token } = this.#session
    if (login === null || token === null)
      throw new GitHubError(GitHubErrorKind.Auth, 'Kiln is not signed in')
    if (account !== login)
      throw new GitHubError(GitHubErrorKind.Auth, `The PWA has only the account ${login}`)
  }
}
