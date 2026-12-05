import type { GraphQLAnswer, Method, RestOptions } from '@kiln/github'
import { errorData, type Channel, type Invoke, type Reply } from './desktop-host.ts'
import { DESKTOP, Unsupported, type Account, type Capabilities, type Host } from './host.ts'

type Answer =
  GraphQLAnswer<unknown> | Error | ((variables: Record<string, unknown>) => GraphQLAnswer<unknown>)

export interface FakeCall {
  kind: 'graphql' | 'rest'
  operation: string
  variables: Record<string, unknown>
  account: string
}

/**
 * The host of the tests: recorded GitHub answers by operation name and account, and a list of
 * the calls. A call with no recorded answer fails, so a test never reaches the network.
 */
export class FakeHost implements Host {
  readonly calls: FakeCall[] = []
  readonly #capabilities: Capabilities
  readonly #accounts: Account[]
  readonly #answers = new Map<string, Answer>()

  constructor(options: { capabilities?: Capabilities; accounts?: Account[] } = {}) {
    this.#capabilities = options.capabilities ?? DESKTOP
    this.#accounts = [...(options.accounts ?? [])]
  }

  /** Records the answer of one operation, for one account or for each account. */
  respond(operation: string, answer: Answer, account = '*'): this {
    this.#answers.set(`${operation}|${account}`, answer)
    return this
  }

  capabilities(): Capabilities {
    return this.#capabilities
  }

  accounts = { list: async () => [...this.#accounts] }

  /** The user signs in to one more account, as `gh auth login` does. */
  addAccount(account: Account): void {
    this.#accounts.push(account)
  }

  github = {
    graphql: async <T>(query: string, variables: Record<string, unknown>, account: string) => {
      const operation = /\b(?:query|mutation)\s+(\w+)/.exec(query)?.[1] ?? 'anonymous'
      this.calls.push({ kind: 'graphql', operation, variables, account })
      const answer =
        this.#answers.get(`${operation}|${account}`) ?? this.#answers.get(`${operation}|*`)
      if (answer === undefined)
        throw new Error(`FakeHost: no answer for ${operation} (account ${account})`)
      if (answer instanceof Error) throw answer
      return (typeof answer === 'function' ? answer(variables) : answer) as GraphQLAnswer<T>
    },
    rest: async <T>(method: string, path: string, _options: unknown, account: string) => {
      const operation = `${method} ${path}`
      this.calls.push({ kind: 'rest', operation, variables: {}, account })
      const answer =
        this.#answers.get(`${operation}|${account}`) ?? this.#answers.get(`${operation}|*`)
      if (answer === undefined)
        throw new Error(`FakeHost: no answer for ${operation} (account ${account})`)
      if (answer instanceof Error) throw answer
      const value = (typeof answer === 'function' ? answer({}) : answer) as { data: T }
      return { status: 200, data: value.data }
    },
  }

  operations = {
    restack: async (repo: string, stack: number) => {
      if (!this.#capabilities.restack)
        throw new Unsupported('Restack works in the Kiln desktop app')
      return { id: `op-${repo}-${stack}`, kind: 'restack' as const, state: 'running' as const }
    },
  }
}

/**
 * The main process of the desktop on a host of the tests: `kiln.invoke` answers each channel
 * with a Reply, as the router of the main process does, and records the channels.
 */
export function fakeMainProcess(host: Host): { invoke: Invoke; channels: Channel[] } {
  const channels: Channel[] = []
  const calls: Record<Channel, (payload: never) => Promise<unknown>> = {
    'accounts:list': () => host.accounts.list(),
    'github:graphql': (p: { query: string; variables: Record<string, unknown>; account: string }) =>
      host.github.graphql(p.query, p.variables, p.account),
    'github:rest': (p: { method: Method; path: string; options: RestOptions; account: string }) =>
      host.github.rest(p.method, p.path, p.options, p.account),
  }
  const invoke: Invoke = async (channel, payload): Promise<Reply> => {
    channels.push(channel)
    try {
      return { ok: true, value: await calls[channel](payload as never) }
    } catch (error) {
      return { ok: false, error: errorData(error) }
    }
  }
  return { invoke, channels }
}
