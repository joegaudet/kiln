import { describe, expect, it, vi } from 'vitest'
import { FakeClock } from '@kiln/host'
import {
  HOSTED_SERVER,
  MemoryKeyStore,
  MemoryStorage,
  REVOKE_URL,
  SignIn,
  SignInState,
  TokenStore,
} from '@kiln/web'

const ROOT = 'https://kiln.ember-workbench.dev/'
const START = Date.UTC(2026, 11, 4, 14, 2)
const HOUR = 3600 * 1000

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const tokens = (n: number) => ({
  accessToken: `ghu_${n}`,
  expiresIn: 28800,
  refreshToken: `ghr_${n}`,
  refreshTokenExpiresIn: 15897600,
})

interface Call {
  url: string
  body: unknown
  authorization: string | null
}

/** The world of one page of the PWA: the server, GitHub, the storage and the address bar. */
function world(
  answers: {
    health?: () => Response
    token?: () => Response
    refresh?: () => Response
    user?: () => Response
  } = {},
) {
  const calls: Call[] = []
  let refreshes = 0
  const answer = {
    health: () => json({ kiln: '1.0.0', app: { slug: 'kiln-review', clientId: 'Iv23liKiln' } }),
    token: () => json(tokens(1)),
    refresh: () => json(tokens(2 + refreshes++)),
    user: () => json({ login: 'joegaudet', id: 1 }),
    ...answers,
  }
  const fetch = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input)
    const headers = new Headers(init.headers)
    calls.push({
      url,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : null,
      authorization: headers.get('authorization'),
    })
    if (url === `${HOSTED_SERVER}/health`) return answer.health()
    if (url === `${HOSTED_SERVER}/auth/token`) return answer.token()
    if (url === `${HOSTED_SERVER}/auth/refresh`) return answer.refresh()
    if (url === 'https://api.github.com/user') return answer.user()
    throw new Error(`No answer for ${url}`)
  }
  const keys = new MemoryKeyStore()
  const page = {
    url: ROOT,
    moves: [] as string[],
    clock: new FakeClock(START),
    session: new MemoryStorage(),
    keys,
    store: new TokenStore(keys),
    calls,
    serverCalls: () => calls.filter(c => c.url.startsWith(HOSTED_SERVER)),
  }
  const start = () =>
    new SignIn({
      server: HOSTED_SERVER,
      redirectUri: ROOT,
      fetch: fetch as typeof globalThis.fetch,
      tokens: page.store,
      session: page.session,
      clock: page.clock,
      location: () => page.url,
      navigate: url => void page.moves.push(url),
      replaceUrl: url => void (page.url = url),
    }).start()
  return { ...page, page, start }
}

const settle = (m: SignIn, state: SignInState) =>
  vi.waitFor(() => expect(m.state).toBe(state), { timeout: 500, interval: 1 })

/** The page after a sign-in at GitHub: the callback with the state that the page saved. */
async function signedIn(w: ReturnType<typeof world>) {
  const first = w.start()
  await settle(first, SignInState.SignedOut)
  first.signIn()
  await vi.waitFor(() => expect(w.page.moves).toHaveLength(1), { timeout: 500, interval: 1 })
  first.stop()
  const state = new URL(w.page.moves[0]!).searchParams.get('state')!
  w.page.url = `${ROOT}?code=c0de&state=${state}`
  const m = w.start()
  await settle(m, SignInState.SignedIn)
  return m
}

describe('SignIn: the sign-in machine of the PWA (FR-3, NFR-4)', () => {
  it('starts signed out when the device has no token and the URL has no callback', async () => {
    const w = world()
    const m = w.start()

    await settle(m, SignInState.SignedOut)

    expect(m.token).toBeNull()
    expect(w.calls).toEqual([])
  })

  it('Sign in reads the client ID from the server, saves a random state and opens GitHub', async () => {
    const w = world()
    w.page.url = `${ROOT}#/?view=cards`
    const m = w.start()
    await settle(m, SignInState.SignedOut)

    m.signIn()

    await vi.waitFor(() => expect(w.moves).toHaveLength(1), { timeout: 500, interval: 1 })
    const url = new URL(w.moves[0]!)
    expect(`${url.origin}${url.pathname}`).toBe('https://github.com/login/oauth/authorize')
    expect([...url.searchParams.keys()].sort()).toEqual([
      'allow_signup',
      'client_id',
      'redirect_uri',
      'state',
    ])
    expect(url.searchParams.get('client_id')).toBe('Iv23liKiln')
    expect(url.searchParams.get('redirect_uri')).toBe(ROOT)
    expect(url.searchParams.get('state')).toMatch(/^[0-9a-f]{64}$/)
    expect(w.session.getItem('kiln.sign-in.state')).toBe(url.searchParams.get('state'))
    expect(w.session.getItem('kiln.sign-in.return')).toBe('/?view=cards')
    expect(m.state).toBe(SignInState.AtGitHub)
  })

  it('a server that does not answer stops the sign-in with its error', async () => {
    const w = world({ health: () => json({ error: 'GitHub refused the key of the app' }, 502) })
    const m = w.start()
    await settle(m, SignInState.SignedOut)

    m.signIn()

    await settle(m, SignInState.Failed)
    expect(m.error).toBe(
      'Kiln could not start the sign-in: The server answered HTTP 502: GitHub refused the key of the app',
    )
    expect(w.moves).toEqual([])
  })

  it('a callback with a state that the page did not make sends nothing to the worker', async () => {
    const w = world()
    w.session.setItem('kiln.sign-in.state', 'a'.repeat(64))
    w.page.url = `${ROOT}?code=c0de&state=${'b'.repeat(64)}`

    const m = w.start()

    await settle(m, SignInState.Failed)
    expect(m.error).toBe('The sign-in did not come from this page. Sign in again.')
    expect(w.calls).toEqual([])
    expect(w.page.url).toBe(ROOT)
    expect(w.session.getItem('kiln.sign-in.state')).toBeNull()
  })

  it('a callback with no saved state is refused too', async () => {
    const w = world()
    w.page.url = `${ROOT}?code=c0de&state=${'b'.repeat(64)}`

    const m = w.start()

    await settle(m, SignInState.Failed)
    expect(m.error).toBe('The sign-in did not come from this page. Sign in again.')
    expect(w.calls).toEqual([])
  })

  it('a callback with an error from GitHub shows the error and sends nothing', async () => {
    const w = world()
    w.session.setItem('kiln.sign-in.state', 'a'.repeat(64))
    w.page.url = `${ROOT}?error=access_denied&error_description=The+user+has+denied+your+application+access.&state=${'a'.repeat(64)}`

    const m = w.start()

    await settle(m, SignInState.Failed)
    expect(m.error).toBe(
      'GitHub did not approve the sign-in: The user has denied your application access.',
    )
    expect(w.calls).toEqual([])
    expect(w.page.url).toBe(ROOT)
  })

  it('a good callback exchanges the code, reads the login and seals the refresh token', async () => {
    const w = world()
    w.page.url = `${ROOT}#/?view=cards`

    const m = await signedIn(w)

    expect(m.login).toBe('joegaudet')
    expect(m.token).toBe('ghu_1')
    expect(m.returnTo).toBe('/?view=cards')
    expect(w.page.url).toBe(ROOT)
    const [exchange, user] = w.calls.slice(1)
    expect(exchange).toEqual({
      url: `${HOSTED_SERVER}/auth/token`,
      body: { code: 'c0de', redirectUri: ROOT },
      authorization: null,
    })
    expect(user).toEqual({
      url: 'https://api.github.com/user',
      body: null,
      authorization: 'Bearer ghu_1',
    })
    await expect(w.store.open()).resolves.toBe('ghr_1')
    expect(w.session.getItem('kiln.sign-in.state')).toBeNull()
  })

  it('keeps no GitHub token in the session storage or the URL (NFR-4)', async () => {
    const w = world()

    await signedIn(w)

    const values = w.session.keys().map(k => w.session.getItem(k) ?? '')
    expect(values.filter(v => /gh[ur]_/.test(v))).toEqual([])
    expect(w.page.url).not.toMatch(/gh[ur]_|code=/)
  })

  it('a code that the worker refuses stops the sign-in with the error of GitHub', async () => {
    const w = world({ token: () => json({ error: 'bad_verification_code' }, 400) })
    const first = w.start()
    await settle(first, SignInState.SignedOut)
    first.signIn()
    await vi.waitFor(() => expect(w.moves).toHaveLength(1), { timeout: 500, interval: 1 })
    first.stop()
    w.page.url = `${ROOT}?code=c0de&state=${new URL(w.moves[0]!).searchParams.get('state')}`

    const m = w.start()

    await settle(m, SignInState.Failed)
    expect(m.error).toBe('GitHub refused the sign-in: bad_verification_code. Sign in again.')
    expect(m.token).toBeNull()
    await expect(w.store.open()).resolves.toBeNull()
  })

  it('the timer gets a new user token 10 minutes before the end, with no reload', async () => {
    const w = world()
    const m = await signedIn(w)
    const before = w.serverCalls().length

    w.clock.tick(8 * HOUR - 10 * 60 * 1000 - 1)
    expect(w.serverCalls()).toHaveLength(before)

    w.clock.tick(1)

    await vi.waitFor(() => expect(m.token).toBe('ghu_2'), { timeout: 500, interval: 1 })
    expect(m.state).toBe(SignInState.SignedIn)
    expect(w.serverCalls().at(-1)).toEqual({
      url: `${HOSTED_SERVER}/auth/refresh`,
      body: { refreshToken: 'ghr_1' },
      authorization: null,
    })
    await expect(w.store.open()).resolves.toBe('ghr_2')
    expect(w.moves).toHaveLength(1)
  })

  it('a refresh that the worker refuses deletes both tokens, and asks for a sign-in', async () => {
    const w = world({ refresh: () => json({ error: 'bad_refresh_token' }, 401) })
    const m = await signedIn(w)

    w.clock.tick(8 * HOUR)

    await settle(m, SignInState.SignedOut)
    expect(m.token).toBeNull()
    expect(m.login).toBeNull()
    expect(w.keys.values.size).toBe(0)
    expect(m.error).toBe('Your sign-in ended. Sign in again.')
  })

  it('a refresh that fails for another reason keeps the stored token', async () => {
    const w = world({ refresh: () => json({ error: 'GitHub did not answer' }, 502) })
    const m = await signedIn(w)

    w.clock.tick(8 * HOUR)

    await settle(m, SignInState.Failed)
    expect(m.error).toBe(
      'Kiln could not refresh the sign-in: The server answered HTTP 502: GitHub did not answer',
    )
    await expect(w.store.open()).resolves.toBe('ghr_1')
  })

  it('opened with no network, the PWA keeps the token, and tries again when asked', async () => {
    let online = false
    const w = world({
      refresh: () => {
        if (!online) throw new TypeError('Failed to fetch')
        return json(tokens(5))
      },
    })
    await w.store.seal('ghr_0')
    const m = w.start()
    await settle(m, SignInState.Failed)
    expect(m.error).toBe('Kiln could not refresh the sign-in: The server did not answer')
    expect(m.offline).toBe(true)
    await expect(w.store.open()).resolves.toBe('ghr_0')

    online = true
    m.retry()

    await settle(m, SignInState.SignedIn)
    expect(m.token).toBe('ghu_5')
    expect(m.error).toBeNull()
    expect(m.offline).toBe(false)
  })

  it('retry does nothing after a failure that a new try cannot fix', async () => {
    const w = world()
    w.page.url = `${ROOT}?code=c0de&state=${'b'.repeat(64)}`
    const m = w.start()
    await settle(m, SignInState.Failed)

    m.retry()

    expect(m.state).toBe(SignInState.Failed)
    expect(m.offline).toBe(false)
    expect(w.calls).toEqual([])
  })

  it('opened again, the PWA uses the stored refresh token, with no new sign-in (NFR-4)', async () => {
    const w = world()
    await w.store.seal('ghr_0')

    const m = w.start()

    await settle(m, SignInState.SignedIn)
    expect(m.login).toBe('joegaudet')
    expect(m.token).toBe('ghu_2')
    expect(w.calls.map(c => c.url)).toEqual([
      `${HOSTED_SERVER}/auth/refresh`,
      'https://api.github.com/user',
    ])
    expect(w.calls[0]!.body).toEqual({ refreshToken: 'ghr_0' })
    await expect(w.store.open()).resolves.toBe('ghr_2')
    expect(w.moves).toEqual([])
  })

  it('Sign out deletes both tokens from the device and stops the timer', async () => {
    const w = world()
    const m = await signedIn(w)

    await m.signOut()

    expect(m.state).toBe(SignInState.SignedOut)
    expect(m.token).toBeNull()
    expect(m.login).toBeNull()
    expect(m.error).toBeNull()
    expect(w.keys.values.size).toBe(0)
    expect(w.clock.pending()).toBe(0)
    expect(REVOKE_URL).toBe('https://github.com/settings/apps/authorizations')
  })
})
