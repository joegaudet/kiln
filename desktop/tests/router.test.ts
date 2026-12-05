import { describe, expect, it } from 'vitest'
import type { Account } from '@kiln/host'
import { APP_ORIGIN } from '../src/app.ts'
import { createRouter, type SenderFrame } from '../src/router.ts'

const APP_FRAME: SenderFrame = { origin: APP_ORIGIN, parent: null }
const ACCOUNTS: Account[] = [
  { login: 'joegaudet', source: 'gh' },
  { login: 'jg-review', source: 'gh' },
]
const TOKENS: Record<string, string> = { joegaudet: 'gho_joe', 'jg-review': 'gho_review' }

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** The main process with fake gh and a fake GitHub: no test calls the network. */
function setup(answer: () => Response = () => json({ data: { viewer: { login: 'jg-review' } } })) {
  const log: string[] = []
  const tokens: string[] = []
  const requests: Array<{ url: string; authorization: string | null }> = []
  const route = createRouter({
    accounts: {
      list: async () => ACCOUNTS,
      token: async login => {
        tokens.push(login)
        return TOKENS[login]!
      },
    },
    fetch: (async (input: string | URL | Request, init: RequestInit = {}) => {
      requests.push({
        url: String(input),
        authorization: new Headers(init.headers).get('authorization'),
      })
      return answer()
    }) as typeof globalThis.fetch,
    log: line => void log.push(line),
  })
  return { route, log, tokens, requests }
}

const graphql = (account: string) => ({
  query: 'query KilnList { viewer { login } }',
  variables: {},
  account,
})

describe('the IPC router of the main process (NFR-1)', () => {
  it('lists the gh accounts for the app frame', async () => {
    const { route } = setup()

    expect(await route('accounts:list', {}, APP_FRAME)).toEqual({ ok: true, value: ACCOUNTS })
  })

  it('adds the token of the account to a GitHub call, and the reply has no token', async () => {
    const { route, requests } = setup()

    const reply = await route('github:graphql', graphql('jg-review'), APP_FRAME)

    expect(reply).toEqual({
      ok: true,
      value: { data: { viewer: { login: 'jg-review' } }, rateLimit: null },
    })
    expect(requests).toEqual([
      { url: 'https://api.github.com/graphql', authorization: 'Bearer gho_review' },
    ])
    expect(JSON.stringify(reply)).not.toContain('gho_')
  })

  it('sends a REST call to api.github.com', async () => {
    const { route, requests } = setup(() => json([]))

    const reply = await route(
      'github:rest',
      { method: 'GET', path: '/user/installations', options: {}, account: 'joegaudet' },
      APP_FRAME,
    )

    expect(reply).toEqual({ ok: true, value: { status: 200, data: [] } })
    expect(requests.map(r => r.url)).toEqual(['https://api.github.com/user/installations'])
  })

  it('ignores a channel that is not in the allowlist, and logs the channel', async () => {
    const { route, log } = setup()

    expect(await route('shell:open', { url: 'file:///etc/passwd' }, APP_FRAME)).toBeNull()
    expect(log).toEqual(['Kiln refused the IPC channel shell:open'])
  })

  it('ignores a message from a document frame or from no frame, and logs the channel', async () => {
    const { route, log, tokens } = setup()

    expect(
      await route('github:graphql', graphql('joegaudet'), { origin: 'null', parent: {} }),
    ).toBe(null)
    expect(await route('accounts:list', {}, { origin: APP_ORIGIN, parent: {} })).toBeNull()
    expect(await route('accounts:list', {}, null)).toBeNull()
    expect(log).toEqual([
      'Kiln refused the IPC channel github:graphql from the frame null',
      'Kiln refused the IPC channel accounts:list from a child frame',
      'Kiln refused the IPC channel accounts:list from no frame',
    ])
    expect(tokens).toEqual([])
  })

  it('ignores a payload with the wrong shape', async () => {
    const { route, log } = setup()

    expect(await route('github:graphql', { query: 1, account: 'joegaudet' }, APP_FRAME)).toBeNull()
    expect(
      await route(
        'github:rest',
        { method: 'TRACE', path: '/user', options: {}, account: 'joegaudet' },
        APP_FRAME,
      ),
    ).toBeNull()
    expect(log).toEqual([
      'Kiln refused a payload on the IPC channel github:graphql',
      'Kiln refused a payload on the IPC channel github:rest',
    ])
  })

  it('gets no token for an account that gh does not list', async () => {
    const { route, tokens } = setup()

    const reply = await route('github:graphql', graphql('--hostname=evil.example'), APP_FRAME)

    expect(reply).toEqual({
      ok: false,
      error: { kind: 'auth', message: 'gh has no account --hostname=evil.example' },
    })
    expect(tokens).toEqual([])
  })

  it('gives a GitHub error back as data, with its kind', async () => {
    const { route } = setup(() => json({ message: 'Bad credentials' }, 401))

    const reply = await route('github:graphql', graphql('joegaudet'), APP_FRAME)

    expect(reply).toMatchObject({ ok: false, error: { kind: 'auth', status: 401 } })
  })
})
