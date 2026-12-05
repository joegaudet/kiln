import { describe, expect, it } from 'vitest'
import { GitHubError, GitHubErrorKind, Method } from '@kiln/github'
import {
  DesktopHost,
  FakeHost,
  FOUR_G,
  Unsupported,
  PWA,
  fakeMainProcess,
  transferMs,
} from '@kiln/host'

const LIST = 'query KilnList($search: String!) { viewer { login } }'
const RATE = { cost: 1, remaining: 4999, resetAt: '2026-12-04T23:00:00Z' }

describe('FakeHost', () => {
  it('answers a GraphQL call with the recorded answer of its operation name', async () => {
    const host = new FakeHost({ accounts: [{ login: 'joegaudet', source: 'gh' }] })
    host.respond('KilnList', { data: { viewer: { login: 'joegaudet' } }, rateLimit: RATE })
    const answer = await host.github.graphql(LIST, { search: 'is:pr' }, 'joegaudet')
    expect(answer).toEqual({ data: { viewer: { login: 'joegaudet' } }, rateLimit: RATE })
    expect(host.calls).toEqual([
      {
        kind: 'graphql',
        operation: 'KilnList',
        variables: { search: 'is:pr' },
        account: 'joegaudet',
      },
    ])
  })

  it('answers by account, so a test can switch accounts (FR-2)', async () => {
    const host = new FakeHost({
      accounts: [
        { login: 'joegaudet', source: 'gh' },
        { login: 'jg-review', source: 'gh' },
      ],
    })
    host.respond('KilnList', { data: { n: 1 }, rateLimit: null }, 'joegaudet')
    host.respond('KilnList', { data: { n: 2 }, rateLimit: null }, 'jg-review')
    expect((await host.github.graphql(LIST, {}, 'jg-review')).data).toEqual({ n: 2 })
    expect((await host.github.graphql(LIST, {}, 'joegaudet')).data).toEqual({ n: 1 })
  })

  it('can answer from the variables', async () => {
    const host = new FakeHost()
    host.respond('KilnList', variables => ({
      data: { echo: variables['search'] },
      rateLimit: null,
    }))
    expect((await host.github.graphql(LIST, { search: 'x' }, 'a')).data).toEqual({ echo: 'x' })
  })

  it('throws a recorded error', async () => {
    const host = new FakeHost()
    host.respond('KilnList', new Error('Bad credentials'))
    await expect(host.github.graphql(LIST, {}, 'a')).rejects.toThrow('Bad credentials')
  })

  it('refuses a call with no recorded answer, so a test never reaches the network', async () => {
    const host = new FakeHost()
    await expect(host.github.graphql(LIST, {}, 'a')).rejects.toThrow(
      'FakeHost: no answer for KilnList (account a)',
    )
  })

  it('lists its accounts and has the capabilities that the test gives', async () => {
    const host = new FakeHost({ capabilities: PWA, accounts: [{ login: 'a', source: 'app' }] })
    expect(host.capabilities()).toBe(PWA)
    expect(await host.accounts.list()).toEqual([{ login: 'a', source: 'app' }])
  })

  it('throws Unsupported for a restack on a host with no restack capability', async () => {
    const host = new FakeHost({ capabilities: PWA })
    await expect(host.operations.restack('joegaudet/ember-lattice', 12)).rejects.toBeInstanceOf(
      Unsupported,
    )
  })
})

describe('FakeHost: the network of the phone runs of NFR-5', () => {
  it('gives the time of an answer on 4G: one round trip, then the bytes at 9 Mbit/s', () => {
    expect(FOUR_G).toEqual({ mbps: 9, rttMs: 170 })
    expect(transferMs(0, FOUR_G)).toBe(170)
    // 112,500 bytes are 900,000 bits: 100 ms at 9 Mbit/s.
    expect(transferMs(112_500, FOUR_G)).toBe(270)
  })

  it('waits that time before each answer, with the network of the host', async () => {
    const waits: number[] = []
    const host = new FakeHost({
      network: { profile: FOUR_G, wait: async ms => void waits.push(ms) },
    })
    const answer = { data: { viewer: { login: 'joegaudet' } }, rateLimit: RATE }
    host.respond('KilnList', answer).respond('GET /x', { data: [1, 2] })

    await host.github.graphql(LIST, {}, 'joegaudet')
    await host.github.rest(Method.Get, '/x', {}, 'joegaudet')

    expect(waits).toEqual([
      transferMs(JSON.stringify(answer).length, FOUR_G),
      transferMs(JSON.stringify([1, 2]).length, FOUR_G),
    ])
  })
})

describe('FakeHost: a sign-in during the test', () => {
  it('lists an account that the test adds, as gh auth login does', async () => {
    const host = new FakeHost()
    expect(await host.accounts.list()).toEqual([])

    host.addAccount({ login: 'joegaudet', source: 'gh' })

    expect(await host.accounts.list()).toEqual([{ login: 'joegaudet', source: 'gh' }])
  })
})

describe('fakeMainProcess: the main process of the desktop, on a FakeHost', () => {
  it('answers each channel with a Reply, as the router of the main process does', async () => {
    const host = new FakeHost({ accounts: [{ login: 'joegaudet', source: 'gh' }] }).respond(
      'KilnList',
      { data: { viewer: { login: 'joegaudet' } }, rateLimit: null },
    )
    const main = fakeMainProcess(host)
    const desktop = new DesktopHost(main.invoke)

    expect(await desktop.accounts.list()).toEqual([{ login: 'joegaudet', source: 'gh' }])
    expect(await desktop.github.graphql('query KilnList { a }', {}, 'joegaudet')).toEqual({
      data: { viewer: { login: 'joegaudet' } },
      rateLimit: null,
    })
    expect(main.channels).toEqual(['accounts:list', 'github:graphql'])
  })

  it('gives a GitHubError back as an error reply', async () => {
    const host = new FakeHost().respond(
      'KilnList',
      new GitHubError(GitHubErrorKind.Auth, 'Bad credentials'),
    )
    const desktop = new DesktopHost(fakeMainProcess(host).invoke)

    await expect(desktop.github.graphql('query KilnList { a }', {}, 'x')).rejects.toMatchObject({
      kind: GitHubErrorKind.Auth,
      message: 'Bad credentials',
    })
  })

  describe('the device flow of the desktop (FR-2, DEC-25)', () => {
    it('gives the code, then the account that the test approves', async () => {
      const host = new FakeHost()

      const code = await host.deviceSignIn!.start()
      const wait = host.deviceSignIn!.wait()
      host.approveDevice('octo-app')

      expect(code.userCode).toBe('WDJB-MJHT')
      expect(await wait).toEqual({ login: 'octo-app', source: 'app' })
      expect(await host.accounts.list()).toEqual([{ login: 'octo-app', source: 'app' }])
      expect(host.deviceCalls).toEqual(['start', 'wait'])
    })

    it('fails the wait when the test denies the app, or the user cancels', async () => {
      const host = new FakeHost()
      await host.deviceSignIn!.start()
      const denied = host.deviceSignIn!.wait()
      host.failDevice(new Error('You did not approve Kiln on GitHub.'))
      await expect(denied).rejects.toThrow('You did not approve Kiln on GitHub.')

      const cancelled = host.deviceSignIn!.wait()
      await host.deviceSignIn!.cancel()
      await expect(cancelled).rejects.toThrow('You cancelled the sign-in.')
    })

    it('signs out of an account of the app', async () => {
      const host = new FakeHost({ accounts: [{ login: 'octo-app', source: 'app' }] })

      await host.deviceSignIn!.signOut('octo-app')

      expect(await host.accounts.list()).toEqual([])
      expect(host.deviceCalls).toEqual(['sign-out octo-app'])
    })

    it('is not on a host of the PWA', () => {
      expect(new FakeHost({ capabilities: PWA }).deviceSignIn).toBeUndefined()
    })

    it('answers on the channels of the main process', async () => {
      const host = new FakeHost()
      const { invoke, channels } = fakeMainProcess(host)

      expect(await invoke('auth:device-start', {})).toMatchObject({ ok: true })
      expect(channels).toEqual(['auth:device-start'])
    })
  })
})
