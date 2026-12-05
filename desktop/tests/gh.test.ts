import { describe, expect, it } from 'vitest'
import { GitHubError, GitHubErrorKind } from '@kiln/github'
import { GhAccounts, type Run } from '../src/gh.ts'

/**
 * The output of `gh auth status --json hosts --hostname github.com`, as gh 2.89.0 prints it.
 * gh prints no token here: only `--show-token` adds one.
 */
const STATUS = {
  hosts: {
    'github.com': [
      {
        state: 'success',
        active: true,
        host: 'github.com',
        login: 'joegaudet',
        tokenSource: 'keyring',
        scopes: 'gist, read:org, repo',
        gitProtocol: 'https',
      },
      {
        state: 'success',
        active: false,
        host: 'github.com',
        login: 'jg-review',
        tokenSource: 'keyring',
        scopes: 'gist, read:org, repo',
        gitProtocol: 'https',
      },
    ],
  },
}

/** gh with no shell: each call gives its file and its argument list. */
function fakeGh(answer: (args: string[]) => string | Error) {
  const calls: string[][] = []
  const run: Run = async (file, args) => {
    calls.push([file, ...args])
    const out = answer(args)
    if (out instanceof Error) throw out
    return { stdout: out }
  }
  return { calls, gh: new GhAccounts(run) }
}

const missing = () => Object.assign(new Error('spawn gh ENOENT'), { code: 'ENOENT' })

describe('GhAccounts: the accounts of gh on the desktop (FR-2)', () => {
  it('lists the github.com accounts of gh auth status, the active account first', async () => {
    const status = structuredClone(STATUS)
    status.hosts['github.com'].reverse()
    const { gh, calls } = fakeGh(() => JSON.stringify(status))

    expect(await gh.list()).toEqual([
      { login: 'joegaudet', source: 'gh' },
      { login: 'jg-review', source: 'gh' },
    ])
    expect(calls).toEqual([['gh', 'auth', 'status', '--json', 'hosts', '--hostname', 'github.com']])
  })

  it('has no account when gh is not installed, or has no github.com account', async () => {
    expect(await fakeGh(() => missing()).gh.list()).toEqual([])
    expect(await fakeGh(() => JSON.stringify({ hosts: {} })).gh.list()).toEqual([])
  })

  it('an old gh with no --json gives no account', async () => {
    expect(await fakeGh(() => 'github.com\n  ✓ Logged in to github.com').gh.list()).toEqual([])
  })

  it('gets the token of one account with gh auth token --user, and does not switch gh', async () => {
    const { gh, calls } = fakeGh(() => 'gho_jgreview\n')

    expect(await gh.token('jg-review')).toBe('gho_jgreview')
    expect(calls).toEqual([
      ['gh', 'auth', 'token', '--hostname', 'github.com', '--user', 'jg-review'],
    ])
  })

  it('a token that gh cannot give is an auth error', async () => {
    const { gh } = fakeGh(() => new Error('no oauth token found for github.com account jg-review'))

    const failure = await gh.token('jg-review').catch(e => e)

    expect(failure).toBeInstanceOf(GitHubError)
    expect(failure).toMatchObject({
      kind: GitHubErrorKind.Auth,
      message: 'gh has no token for jg-review',
    })
  })
})
