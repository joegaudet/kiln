import { describe, expect, it } from 'vitest'
import { GitHubError } from '@kiln/github'
import { DESKTOP, DesktopHost, Unsupported, type Invoke } from '@kiln/host'

/** The kiln.invoke of the preload script, with recorded replies of the main process. */
function bridge(replies: Record<string, unknown>) {
  const calls: Array<[string, unknown]> = []
  const invoke: Invoke = async (channel, payload) => {
    calls.push([channel, payload])
    return replies[channel]
  }
  return { calls, host: new DesktopHost(invoke) }
}

describe('DesktopHost: the host of the desktop build (DEC-13, NFR-1)', () => {
  it('has each capability of the desktop', () => {
    expect(bridge({}).host.capabilities()).toBe(DESKTOP)
  })

  it('lists the gh accounts of the main process', async () => {
    const accounts = [
      { login: 'joegaudet', source: 'gh' },
      { login: 'jg-review', source: 'gh' },
    ]
    const { host, calls } = bridge({ 'accounts:list': { ok: true, value: accounts } })

    expect(await host.accounts.list()).toEqual(accounts)
    expect(calls).toEqual([['accounts:list', {}]])
  })

  it('sends a GraphQL call with its account, and never a token', async () => {
    const answer = { data: { viewer: { login: 'jg-review' } }, rateLimit: null }
    const { host, calls } = bridge({ 'github:graphql': { ok: true, value: answer } })

    const result = await host.github.graphql('query KilnList { viewer { login } }', {}, 'jg-review')

    expect(result).toEqual(answer)
    expect(calls).toEqual([
      [
        'github:graphql',
        { query: 'query KilnList { viewer { login } }', variables: {}, account: 'jg-review' },
      ],
    ])
  })

  it('sends a REST call with its method, path and options', async () => {
    const { host, calls } = bridge({
      'github:rest': { ok: true, value: { status: 200, data: [] } },
    })

    await host.github.rest('GET', '/user/installations', {}, 'joegaudet')

    expect(calls).toEqual([
      [
        'github:rest',
        { method: 'GET', path: '/user/installations', options: {}, account: 'joegaudet' },
      ],
    ])
  })

  it('gives an error of the main process back as the same GitHubError', async () => {
    const error = { kind: 'rate-limit', message: 'No points left', status: 403, resetAt: 'T' }
    const { host } = bridge({ 'github:graphql': { ok: false, error } })

    const failure = await host.github.graphql('query KilnList { a }', {}, 'joegaudet').catch(e => e)

    expect(failure).toBeInstanceOf(GitHubError)
    expect(failure).toMatchObject({ kind: 'rate-limit', message: 'No points left', status: 403 })
    expect(failure.resetAt).toBe('T')
  })

  it('a call that the main process refuses fails, and says so', async () => {
    const { host } = bridge({ 'github:graphql': null })

    await expect(host.github.graphql('query KilnList { a }', {}, 'joegaudet')).rejects.toThrow(
      'The desktop app refused the call github:graphql',
    )
  })

  it('has no restack until the writes of WI-6', async () => {
    await expect(bridge({}).host.operations.restack('joegaudet/kiln', 12)).rejects.toBeInstanceOf(
      Unsupported,
    )
  })

  it('signs in with the Kiln GitHub App through the main process (FR-2, DEC-25)', async () => {
    const code = {
      userCode: 'WDJB-MJHT',
      verificationUri: 'https://github.com/login/device',
      expiresAt: '2026-12-05T10:15:00.000Z',
    }
    const { host, calls } = bridge({
      'auth:device-start': { ok: true, value: code },
      'auth:device-wait': { ok: true, value: { login: 'octo-app', source: 'app' } },
      'auth:device-cancel': { ok: true, value: null },
      'auth:sign-out': { ok: true, value: null },
    })

    expect(await host.deviceSignIn.start()).toEqual(code)
    expect(await host.deviceSignIn.wait()).toEqual({ login: 'octo-app', source: 'app' })
    await host.deviceSignIn.cancel()
    await host.deviceSignIn.signOut('octo-app')

    expect(calls).toEqual([
      ['auth:device-start', {}],
      ['auth:device-wait', {}],
      ['auth:device-cancel', {}],
      ['auth:sign-out', { account: 'octo-app' }],
    ])
  })
})
