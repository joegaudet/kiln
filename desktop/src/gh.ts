// The accounts of gh on the desktop (FR-2). The main process lists the github.com accounts of
// `gh auth status` and gets a token for each call with `gh auth token --user`. It never runs
// `gh auth switch`, so the active account of gh does not change. gh runs with an argument list
// and no shell.
// https://cli.github.com/manual/gh_auth_status
// https://cli.github.com/manual/gh_auth_token
// The JSON shape is the output of gh 2.89.0: { hosts: { "github.com": [{ login, active, … }] } }.
import { GitHubError, GitHubErrorKind } from '@kiln/github'
import type { Account } from '@kiln/host'

/** `execFile` with no shell: the file, its arguments, and its standard output. */
export type Run = (file: string, args: string[]) => Promise<{ stdout: string }>

interface StatusEntry {
  login?: unknown
  active?: unknown
}

export const GITHUB_HOST = 'github.com'

export class GhAccounts {
  readonly #run: Run

  constructor(run: Run) {
    this.#run = run
  }

  /**
   * The github.com accounts of gh, the active account first. With no gh, or with no account,
   * the list is empty, and the app offers the other ways to sign in.
   */
  async list(): Promise<Account[]> {
    let entries: StatusEntry[] | undefined
    try {
      const { stdout } = await this.#run('gh', [
        'auth',
        'status',
        '--json',
        'hosts',
        '--hostname',
        GITHUB_HOST,
      ])
      entries = (JSON.parse(stdout) as { hosts?: Record<string, StatusEntry[]> }).hosts?.[
        GITHUB_HOST
      ]
    } catch {
      // No gh, or an old gh with no --json: the app offers the other ways to sign in.
      return []
    }
    if (!Array.isArray(entries)) return []
    const logins = entries
      .filter(entry => typeof entry.login === 'string')
      .sort((a, b) => Number(b.active === true) - Number(a.active === true))
      .map(entry => entry.login as string)
    return [...new Set(logins)].map(login => ({ login, source: 'gh' }))
  }

  /** The token of one account. It stays in the main process. */
  async token(login: string): Promise<string> {
    let stdout = ''
    try {
      ;({ stdout } = await this.#run('gh', [
        'auth',
        'token',
        '--hostname',
        GITHUB_HOST,
        '--user',
        login,
      ]))
    } catch {
      // gh writes the reason to stderr. It can name the account, but never a token.
    }
    const token = stdout.trim()
    if (token === '') throw new GitHubError(GitHubErrorKind.Auth, `gh has no token for ${login}`)
    return token
  }
}
