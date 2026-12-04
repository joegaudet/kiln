import { describe, expect, it } from 'vitest'
import { FakeHost, Unsupported, PWA } from '@kiln/host'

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
