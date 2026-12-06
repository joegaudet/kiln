import type Owner from '@ember/owner'
import { FakeClock, linksAnswer, listAnswer, restackAnswer, stack12Nodes } from '@kiln/host'
import type { GraphQLAnswer } from '@kiln/github'
import {
  HOSTED_SERVER,
  MemoryKeyStore,
  MemoryStorage,
  RETURN_KEY,
  SignIn,
  STATE_KEY,
  TokenStore,
} from '@kiln/web'
import type ClockService from 'kiln/services/clock'
import type HostService from 'kiln/services/host'
import { START } from './kiln'

/** The root of the PWA, and its redirect URI. */
export const ROOT = 'https://kiln.ember-workbench.dev/'
export const STATE = 'a'.repeat(64)
export const HOUR = 3600 * 1000

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const tokens = (n: number) => ({
  accessToken: `ghu_${n}`,
  expiresIn: 28800,
  refreshToken: `ghr_${n}`,
  refreshTokenExpiresIn: 15897600,
})

/** The raw GraphQL answer of GitHub for a recorded answer. */
const graphql = ({ data, rateLimit }: GraphQLAnswer<unknown>) =>
  json({ data: { ...(data as object), rateLimit } })

export interface PageOptions {
  /** The page opens as the callback of GitHub, with the state that the page saved. */
  callback?: boolean
  /** The route before the move to GitHub. */
  route?: string
  /** The state in the callback, when it is not the saved one. */
  wrongState?: boolean
  refresh?: () => Response
}

/**
 * One page of the PWA with no network: the auth worker, GitHub and the address bar are fakes,
 * and the storage is in memory.
 */
export function webPage(options: PageOptions = {}) {
  const session = new MemoryStorage()
  const keys = new MemoryKeyStore()
  const calls: string[] = []
  let refreshes = 0
  const page = {
    url: ROOT,
    /** False: each call fails as a fetch with no network does. */
    network: true,
    moves: [] as string[],
    session,
    keys,
    store: new TokenStore(keys),
    clock: new FakeClock(START),
    calls,
    serverCalls: () => calls.filter(url => url.startsWith(HOSTED_SERVER)),
    fetch: (async (input: string | URL | Request, init: RequestInit = {}) => {
      const url = String(input)
      calls.push(url)
      if (!page.network) throw new TypeError('Failed to fetch')
      if (url === `${HOSTED_SERVER}/health`)
        return json({ kiln: '1.0.0', app: { slug: 'kiln-review', clientId: 'Iv23liKiln' } })
      if (url === `${HOSTED_SERVER}/auth/token`) return json(tokens(1))
      if (url === `${HOSTED_SERVER}/auth/refresh`)
        return options.refresh?.() ?? json(tokens(2 + refreshes++))
      if (url === 'https://api.github.com/user') return json({ login: 'joegaudet', id: 1 })
      if (url === 'https://api.github.com/graphql') {
        const body = JSON.parse(String(init.body)) as {
          query: string
          variables: Record<string, unknown>
        }
        if (body.query.includes('KilnList')) return graphql(listAnswer(stack12Nodes()))
        if (body.query.includes('KilnRestack'))
          return graphql(restackAnswer({ 'virtual/port-tests': 2 })(body.variables))
        if (body.query.includes('KilnLinks')) return graphql(linksAnswer()(body.variables))
      }
      throw new Error(`No answer for ${url}`)
    }) as typeof globalThis.fetch,
  }
  if (options.callback) {
    session.setItem(STATE_KEY, STATE)
    if (options.route) session.setItem(RETURN_KEY, options.route)
    page.url = `${ROOT}?code=c0de&state=${options.wrongState ? 'b'.repeat(64) : STATE}`
  }
  return page
}

export type WebPage = ReturnType<typeof webPage>

/** Starts the PWA of this page before `visit`: the sign-in machine, then WebHost. */
export async function startWeb(owner: Owner, page: WebPage): Promise<SignIn> {
  ;(owner.lookup('service:clock') as ClockService).use(page.clock)
  const signIn = new SignIn({
    server: HOSTED_SERVER,
    redirectUri: ROOT,
    fetch: page.fetch,
    tokens: page.store,
    session: page.session,
    clock: page.clock,
    location: () => page.url,
    navigate: url => void page.moves.push(url),
    replaceUrl: url => void (page.url = url),
  })
  await (owner.lookup('service:host') as HostService).startWeb(signIn, page.fetch)
  return signIn
}
