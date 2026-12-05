// The IPC router of the main process (NFR-1). The page sends each call through the one function
// of the preload script. The router answers only the channels of its allowlist, only from the
// top frame of the app, and only with a payload of the right shape. It ignores each other
// message and logs its channel. It adds the token of the gh account, so the page never holds one.
// https://github.com/electron/electron/blob/v45.6.1/docs/tutorial/security.md (items 17 and 20)
import { createGitHubClient, GitHubError, type Method, type RestOptions } from '@kiln/github'
import { CHANNELS, errorData, type Account, type Channel, type Reply } from '@kiln/host'
import { APP_ORIGIN } from './app.ts'
import type { GhAccounts } from './gh.ts'

/** The part of Electron's WebFrameMain that the check reads. */
export interface SenderFrame {
  readonly origin: string
  readonly parent: unknown
}

export interface RouterDeps {
  accounts: Pick<GhAccounts, 'list' | 'token'>
  fetch: typeof globalThis.fetch
  log: (line: string) => void
}

const METHODS: readonly Method[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

interface GraphQLCall {
  query: string
  variables: Record<string, unknown>
  account: string
}

interface RestCall {
  method: Method
  path: string
  options: RestOptions
  account: string
}

const isGraphQLCall = (p: unknown): p is GraphQLCall =>
  isObject(p) &&
  typeof p.query === 'string' &&
  isObject(p.variables) &&
  typeof p.account === 'string'

const isRestCall = (p: unknown): p is RestCall =>
  isObject(p) &&
  METHODS.includes(p.method as Method) &&
  typeof p.path === 'string' &&
  p.path.startsWith('/') &&
  isObject(p.options) &&
  (p.options.media === undefined || p.options.media === 'json' || p.options.media === 'raw') &&
  typeof p.account === 'string'

export type Route = (
  channel: unknown,
  payload: unknown,
  sender: SenderFrame | null,
) => Promise<Reply | null>

export function createRouter({ accounts, fetch, log }: RouterDeps): Route {
  /** The accounts of the last list. A GitHub call needs one of them. */
  let known: Promise<Account[]> | null = null
  const list = () => (known = accounts.list())

  const client = (account: string) =>
    createGitHubClient({ fetch, token: () => accounts.token(account) })

  /** Only an account that gh lists, so no other text reaches the arguments of gh. */
  async function checked(account: string): Promise<void> {
    const logins = (await (known ?? list())).map(a => a.login)
    if (!logins.includes(account)) throw new GitHubError('auth', `gh has no account ${account}`)
  }

  const handlers: Record<Channel, (payload: unknown) => Promise<unknown> | null> = {
    'accounts:list': () => list(),
    'github:graphql': payload => {
      if (!isGraphQLCall(payload)) return null
      const { query, variables, account } = payload
      return checked(account).then(() => client(account).graphql(query, variables))
    },
    'github:rest': payload => {
      if (!isRestCall(payload)) return null
      const { method, path, options, account } = payload
      return checked(account).then(() => client(account).rest(method, path, options))
    },
  }

  return async (channel, payload, sender) => {
    const name = String(channel)
    if (!CHANNELS.includes(channel as Channel)) {
      log(`Kiln refused the IPC channel ${name}`)
      return null
    }
    if (sender === null) {
      log(`Kiln refused the IPC channel ${name} from no frame`)
      return null
    }
    if (sender.origin !== APP_ORIGIN) {
      log(`Kiln refused the IPC channel ${name} from the frame ${sender.origin}`)
      return null
    }
    if (sender.parent !== null) {
      log(`Kiln refused the IPC channel ${name} from a child frame`)
      return null
    }
    const call = handlers[channel as Channel](payload)
    if (call === null) {
      log(`Kiln refused a payload on the IPC channel ${name}`)
      return null
    }
    try {
      return { ok: true, value: await call }
    } catch (error) {
      return { ok: false, error: errorData(error) }
    }
  }
}
