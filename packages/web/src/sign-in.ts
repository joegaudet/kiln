// The sign-in of the PWA (FR-3, NFR-4, DEC-14, ADR-0003): a Switchyard machine. The web flow of
// the Kiln GitHub App goes to github.com, and the auth worker exchanges the code and refreshes
// the user token (worker/src/routes.ts). The user token stays in this machine, in memory. The
// refresh token goes only into the TokenStore, sealed.
//
// Sources (spike FW-1 of the plan; docs.github.com was not reachable when this was written):
// - The authorize URL and its parameters allow_signup, client_id, redirect_uri and state (a
//   GitHub App has no scope): oauthAuthorizationUrl of @octokit/oauth-authorization-url 8.0.0.
// - The callback has code and state in the query, or error and error_description: the callback
//   route of @octokit/oauth-app 8.0.4 (middleware/handle-request.js).
// - GET /user (users/get-authenticated) gives `login`: the REST description of
//   @octokit/openapi 24.0.0.
// - The redirect URI is the root of the app, with no fragment (RFC 6749 section 3.1.2). The
//   plan had `#/auth/callback`; the change is in its changelog.
import { createGitHubClient, GitHubError, GitHubErrorKind, Method } from '@kiln/github'
import { always, invoke, Machine, onEntry, onExit, State, transition } from '@switchyard-ts/core'
import type { SessionPort } from './memory-storage.ts'
import { checkServer, ServerError, serverUrl } from './server.ts'
import type { TokenStore } from './token-store.ts'

export const AUTHORIZE_URL = 'https://github.com/login/oauth/authorize'

/** Where a user revokes the Kiln GitHub App. Not checked yet: FW-1 checks it. */
export const REVOKE_URL = 'https://github.com/settings/apps/authorizations'

/** The keys of the sign-in in `sessionStorage`. Neither one is a token. */
export const STATE_KEY = 'kiln.sign-in.state'
export const RETURN_KEY = 'kiln.sign-in.return'

/** The refresh starts this long before the user token ends. */
export const REFRESH_BEFORE = 10 * 60 * 1000

export const TEXT = {
  wrongState: 'The sign-in did not come from this page. Sign in again.',
  ended: 'Your sign-in ended. Sign in again.',
} as const

export interface SignInClock {
  now(): number
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(handle: never): void
}

export interface SignInDeps {
  /** The auth worker: the hosted one or your own (FR-29). */
  server: string
  /** The root of the app. A callback URL of the GitHub App. */
  redirectUri: string
  fetch: typeof globalThis.fetch
  tokens: TokenStore
  session: SessionPort
  clock: SignInClock
  /** The URL of the page now. */
  location(): string
  /** A full-page move: to the authorize page of GitHub. */
  navigate(url: string): void
  /** Changes the URL of the page with no reload (`history.replaceState`). */
  replaceUrl(url: string): void
}

export class SignInState extends State {
  declare private readonly brand: never
  /** Reads the callback in the URL, or opens the stored refresh token. */
  static Starting = SignInState.of('starting')
  static Opened = SignInState.of('opened')
  static SignedOut = SignInState.of('signedOut')
  /** Reads the client ID from the server, then moves the page to GitHub. */
  static AtGitHub = SignInState.of('atGitHub')
  static Exchange = SignInState.of('exchange')
  static SignedIn = SignInState.of('signedIn')
  static Refresh = SignInState.of('refresh')
  static Failed = SignInState.of('failed')
}

/** The answer of POST /auth/token and POST /auth/refresh of the worker. */
interface WorkerTokens {
  accessToken: string
  expiresIn: number | null
  refreshToken: string | null
}

/** An answer of the worker that is not tokens. */
class WorkerRefusal extends ServerError {
  constructor(
    readonly status: number,
    readonly code: string | null,
  ) {
    super(`The server answered HTTP ${status}: ${code ?? 'no error text'}`)
  }
}

/** The refresh token is gone or refused: the user signs in again. */
class SignInEnded extends Error {}

/** The server or GitHub did not answer: a new try can work when the network comes back. */
class Unreachable extends ServerError {}

const unreachable = (error: unknown) =>
  error instanceof Unreachable ||
  (error instanceof GitHubError && error.kind === GitHubErrorKind.Network)

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

function randomState(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32))
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
}

type Next = 'exchange' | 'failed' | 'refresh' | 'signed-out'

export class SignIn extends Machine<SignInState> {
  /** The login of the account, from GET /user. */
  login: string | null = null
  /** The text of the last failure, for the page. */
  error: string | null = null
  /** The route of the app before the move to GitHub, without the `#`. */
  returnTo: string | null = null
  /** The refresh token is gone or refused. */
  ended = false
  /** The last failure was the network: the server or GitHub did not answer. */
  offline = false
  /** The last refresh failed and kept the stored token, so `retry` can try it again. */
  retryable = false

  readonly #deps: SignInDeps
  readonly #server: string

  /** The URL of the server of the sign-in, with no slash at the end. */
  get server(): string {
    return this.#server
  }
  #token: string | null = null
  #expiresAt: number | null = null
  #code: string | null = null
  #stored = false
  #timer: unknown = null

  constructor(deps: SignInDeps) {
    super()
    this.#deps = deps
    this.#server = serverUrl(deps.server)
  }

  /** The user token, in memory only (NFR-4). */
  get token(): string | null {
    return this.#token
  }

  /** Where the machine goes after Starting. */
  get next(): Next {
    if (this.#code !== null) return 'exchange'
    if (this.error !== null) return 'failed'
    return this.#stored ? 'refresh' : 'signed-out'
  }

  @invoke(SignInState.Starting, { onDone: SignInState.Opened, onError: SignInState.SignedOut })
  async open(): Promise<void> {
    if (this.#readCallback()) return
    this.#stored = (await this.#deps.tokens.open()) !== null
  }

  @always({
    from: SignInState.Opened,
    to: SignInState.Exchange,
    guard: (m: SignIn) => m.next === 'exchange',
  })
  @always({
    from: SignInState.Opened,
    to: SignInState.Failed,
    guard: (m: SignIn) => m.next === 'failed',
  })
  @always({
    from: SignInState.Opened,
    to: SignInState.Refresh,
    guard: (m: SignIn) => m.next === 'refresh',
  })
  @always({
    from: SignInState.Opened,
    to: SignInState.SignedOut,
    guard: (m: SignIn) => m.next === 'signed-out',
  })
  opened(): void {}

  @transition({ from: [SignInState.SignedOut, SignInState.Failed], to: SignInState.AtGitHub })
  signIn(): void {
    this.error = null
    this.ended = false
    this.offline = false
    this.retryable = false
  }

  @invoke(SignInState.AtGitHub, { onError: SignInState.Failed })
  async authorize(signal: AbortSignal): Promise<void> {
    try {
      const health = await checkServer(this.#server, this.#deps.fetch)
      if (signal.aborted) return
      const state = randomState()
      const route = new URL(this.#deps.location()).hash.replace(/^#/, '')
      const { session } = this.#deps
      session.setItem(STATE_KEY, state)
      if (route === '') session.removeItem(RETURN_KEY)
      else session.setItem(RETURN_KEY, route)
      const params = new URLSearchParams({
        allow_signup: 'true',
        client_id: health.app.clientId,
        redirect_uri: this.#deps.redirectUri,
        state,
      })
      this.#deps.navigate(`${AUTHORIZE_URL}?${params}`)
    } catch (error) {
      this.error = `Kiln could not start the sign-in: ${messageOf(error)}`
      throw error
    }
  }

  @invoke(SignInState.Exchange, { onDone: SignInState.SignedIn, onError: SignInState.Failed })
  async exchange(signal: AbortSignal): Promise<void> {
    const code = this.#code
    this.#code = null
    try {
      const tokens = await this.#post('/auth/token', {
        code,
        redirectUri: this.#deps.redirectUri,
      })
      await this.#accept(tokens, signal)
    } catch (error) {
      this.error =
        error instanceof WorkerRefusal && error.status === 400 && error.code !== null
          ? `GitHub refused the sign-in: ${error.code}. Sign in again.`
          : `Kiln could not finish the sign-in: ${messageOf(error)}`
      throw error
    }
  }

  @onEntry(SignInState.SignedIn)
  schedule(): void {
    if (this.#expiresAt === null) return
    const wait = Math.max(0, this.#expiresAt - REFRESH_BEFORE - this.#deps.clock.now())
    this.#timer = this.#deps.clock.setTimeout(() => this.refresh(), wait)
  }

  @onExit(SignInState.SignedIn)
  unschedule(): void {
    if (this.#timer !== null) this.#deps.clock.clearTimeout(this.#timer as never)
    this.#timer = null
  }

  /** Gets a new user token. The timer calls it 10 minutes before the end. */
  @transition({ from: SignInState.SignedIn, to: SignInState.Refresh })
  refresh(): void {}

  @invoke(SignInState.Refresh, { onDone: SignInState.SignedIn, onError: SignInState.Failed })
  async renew(signal: AbortSignal): Promise<void> {
    try {
      const stored = await this.#deps.tokens.open()
      if (stored === null) throw new SignInEnded()
      const tokens = await this.#post('/auth/refresh', { refreshToken: stored }).catch(
        (error: unknown) => {
          throw error instanceof WorkerRefusal && error.status === 401 ? new SignInEnded() : error
        },
      )
      await this.#accept(tokens, signal)
    } catch (error) {
      if (error instanceof SignInEnded) {
        await this.#deps.tokens.clear()
        this.#forget()
        this.ended = true
        this.error = TEXT.ended
      } else {
        this.error = `Kiln could not refresh the sign-in: ${messageOf(error)}`
        this.offline = unreachable(error)
        this.retryable = true
      }
      throw error
    }
  }

  /** A refused refresh: the tokens are gone, and the page shows Sign in (FR-3). */
  @always({ from: SignInState.Failed, to: SignInState.SignedOut, guard: (m: SignIn) => m.ended })
  endSignIn(): void {}

  /** Deletes both tokens from the device (FR-3). */
  async signOut(): Promise<void> {
    await this.#deps.tokens.clear()
    this.leave()
  }

  @transition({
    from: [SignInState.SignedIn, SignInState.Refresh, SignInState.Failed],
    to: SignInState.SignedOut,
  })
  leave(): void {
    this.#forget()
    this.error = null
    this.offline = false
    this.retryable = false
  }

  /** Tries the refresh again, for example when the network comes back. */
  @transition({
    from: SignInState.Failed,
    to: SignInState.Refresh,
    guard: (m: SignIn) => m.retryable,
  })
  retry(): void {
    this.error = null
    this.offline = false
    this.retryable = false
  }

  /** Reads `code` and `state`, or `error`, from the URL. True when the URL has a callback. */
  #readCallback(): boolean {
    const url = new URL(this.#deps.location())
    const query = url.searchParams
    if (!query.has('code') && !query.has('error')) return false
    const { session } = this.#deps
    const expected = session.getItem(STATE_KEY)
    this.returnTo = session.getItem(RETURN_KEY)
    session.removeItem(STATE_KEY)
    session.removeItem(RETURN_KEY)
    this.#deps.replaceUrl(`${url.origin}${url.pathname}${url.hash}`)
    if (expected === null || query.get('state') !== expected) this.error = TEXT.wrongState
    else if (query.has('error'))
      this.error = `GitHub did not approve the sign-in: ${query.get('error_description') ?? query.get('error')}`
    else this.#code = query.get('code')
    return true
  }

  async #post(path: string, body: Record<string, unknown>): Promise<WorkerTokens> {
    let response: Response
    try {
      response = await this.#deps.fetch(`${this.#server}${path}`, {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    } catch {
      throw new Unreachable('The server did not answer')
    }
    const data = (await response.json().catch(() => null)) as
      (Partial<WorkerTokens> & { error?: unknown }) | null
    if (!response.ok)
      throw new WorkerRefusal(response.status, typeof data?.error === 'string' ? data.error : null)
    if (typeof data?.accessToken !== 'string') throw new ServerError('The server sent no token')
    return {
      accessToken: data.accessToken,
      expiresIn: typeof data.expiresIn === 'number' ? data.expiresIn : null,
      refreshToken: typeof data.refreshToken === 'string' ? data.refreshToken : null,
    }
  }

  /** Keeps the user token in memory, seals the refresh token, and reads the login. */
  async #accept(tokens: WorkerTokens, signal: AbortSignal): Promise<void> {
    if (signal.aborted) return
    const now = this.#deps.clock.now()
    if (tokens.refreshToken !== null) await this.#deps.tokens.seal(tokens.refreshToken)
    if (signal.aborted) return
    this.#token = tokens.accessToken
    this.#expiresAt = tokens.expiresIn === null ? null : now + tokens.expiresIn * 1000
    if (this.login === null) {
      const github = createGitHubClient({ fetch: this.#deps.fetch, token: () => this.#token ?? '' })
      const { data } = await github.rest<{ login: string }>(Method.Get, '/user')
      this.login = data.login
    }
  }

  #forget(): void {
    this.#token = null
    this.#expiresAt = null
    this.login = null
  }
}
