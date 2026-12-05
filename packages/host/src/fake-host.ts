import type { GraphQLAnswer, Method, RestOptions } from '@kiln/github'
import { transferMs, type NetworkProfile } from './network.ts'
import { errorData, type Channel, type Invoke, type Reply } from './desktop-host.ts'
import {
  DESKTOP,
  Unsupported,
  type Account,
  type Capabilities,
  type DeviceCode,
  type DeviceSignInPort,
  type Host,
} from './host.ts'

/** A REST answer of FakeHost: the data of the answer. */
type RestData = { data: unknown }

type Answer =
  | GraphQLAnswer<unknown>
  | RestData
  | Error
  | ((variables: Record<string, unknown>) => GraphQLAnswer<unknown> | RestData)

/** The wait of the device flow that runs now. */
interface Waiting {
  resolve: (account: Account) => void
  reject: (error: Error) => void
}

export interface FakeCall {
  kind: 'graphql' | 'rest'
  operation: string
  variables: Record<string, unknown>
  account: string
}

/** The network of a FakeHost: the profile, and the wait (a test gives its own). */
export interface FakeNetwork {
  profile: NetworkProfile
  wait?: (ms: number) => Promise<void>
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

  readonly #network: FakeNetwork | null

  /** With `network`, each answer waits the time that it takes on that network (NFR-5). */
  constructor(
    options: { capabilities?: Capabilities; accounts?: Account[]; network?: FakeNetwork } = {},
  ) {
    this.#capabilities = options.capabilities ?? DESKTOP
    this.#accounts = [...(options.accounts ?? [])]
    this.#network = options.network ?? null
    if (this.#capabilities.build === 'desktop') this.deviceSignIn = this.#deviceSignIn()
  }

  /** The code that `deviceSignIn.start` gives. */
  deviceCode: DeviceCode = {
    userCode: 'WDJB-MJHT',
    verificationUri: 'https://github.com/login/device',
    expiresAt: '2026-12-05T10:15:00.000Z',
  }

  /** The calls of the device flow: start, wait, cancel and `sign-out <login>`. */
  readonly deviceCalls: string[] = []

  /** The device flow of the desktop (FR-2, DEC-25). The PWA host has none. */
  deviceSignIn?: DeviceSignInPort

  /** The page of the app, in a PWA test (FR-9). */
  installUrl?: () => Promise<string | null>

  #waiting: Waiting | null = null

  /** The user approves the app on GitHub: the wait gives this account, and the list has it. */
  approveDevice(login: string): void {
    const account: Account = { login, source: 'app' }
    this.#accounts.push(account)
    this.#settle(waiting => waiting.resolve(account))
  }

  /** GitHub stops the sign-in, for example when the user denies the app. */
  failDevice(error: Error): void {
    this.#settle(waiting => waiting.reject(error))
  }

  #settle(how: (waiting: Waiting) => void): void {
    const waiting = this.#waiting
    this.#waiting = null
    if (waiting !== null) how(waiting)
  }

  #deviceSignIn(): DeviceSignInPort {
    return {
      start: async () => {
        this.deviceCalls.push('start')
        return { ...this.deviceCode }
      },
      // Not a test waiter: it waits for the user. The test calls approveDevice or failDevice.
      wait: () => {
        this.deviceCalls.push('wait')
        return new Promise<Account>((resolve, reject) => (this.#waiting = { resolve, reject }))
      },
      cancel: async () => {
        this.deviceCalls.push('cancel')
        this.failDevice(new Error('You cancelled the sign-in.'))
      },
      signOut: async login => {
        this.deviceCalls.push(`sign-out ${login}`)
        const index = this.#accounts.findIndex(a => a.login === login && a.source === 'app')
        if (index >= 0) this.#accounts.splice(index, 1)
      },
    }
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
      const value = (typeof answer === 'function' ? answer(variables) : answer) as GraphQLAnswer<T>
      await this.#transfer(value)
      return value
    },
    rest: async <T>(method: Method, path: string, _options: unknown, account: string) => {
      const operation = `${method.value} ${path}`
      this.calls.push({ kind: 'rest', operation, variables: {}, account })
      const answer =
        this.#answers.get(`${operation}|${account}`) ?? this.#answers.get(`${operation}|*`)
      if (answer === undefined)
        throw new Error(`FakeHost: no answer for ${operation} (account ${account})`)
      if (answer instanceof Error) throw answer
      const value = (typeof answer === 'function' ? answer({}) : answer) as { data: T }
      await this.#transfer(value.data)
      return { status: 200, data: value.data }
    },
  }

  /** Waits the time of the answer on the network of the host, if it has one. */
  async #transfer(body: unknown): Promise<void> {
    const network = this.#network
    if (network === null) return
    const wait = network.wait ?? (ms => new Promise<void>(done => setTimeout(done, ms)))
    await wait(transferMs(JSON.stringify(body).length, network.profile))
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
  const device = () => {
    if (host.deviceSignIn === undefined) throw new Unsupported('This host has no device flow')
    return host.deviceSignIn
  }
  const calls: Record<Channel, (payload: never) => Promise<unknown>> = {
    'accounts:list': () => host.accounts.list(),
    'github:graphql': (p: { query: string; variables: Record<string, unknown>; account: string }) =>
      host.github.graphql(p.query, p.variables, p.account),
    'github:rest': (p: { method: Method; path: string; options: RestOptions; account: string }) =>
      host.github.rest(p.method, p.path, p.options, p.account),
    'auth:device-start': () => device().start(),
    'auth:device-wait': () => device().wait(),
    'auth:device-cancel': () => device().cancel(),
    'auth:sign-out': (p: { account: string }) => device().signOut(p.account),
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
