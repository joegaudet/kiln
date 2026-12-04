import Service from '@ember/service'
import { tracked } from '@glimmer/tracking'
import type { GraphQLAnswer } from '@kiln/github'
import type { Host } from '@kiln/host'

/**
 * The host of this build (DEC-13): DesktopHost, WebHost or, in tests, FakeHost. Each call of the
 * app outside the page goes through it. The account is the one that the lists are for.
 */
export default class HostService extends Service {
  @tracked host: Host | null = null
  @tracked account: string | null = null

  /** Starts Kiln on a host. The lists are for the first account of the host. */
  async use(host: Host): Promise<void> {
    const accounts = await host.accounts.list()
    this.host = host
    this.account = accounts[0]?.login ?? null
  }

  /** True when Kiln has a host and an account, so it can read GitHub. */
  get ready(): boolean {
    return this.host !== null && this.account !== null
  }

  /** One GraphQL call for the account of the lists. */
  graphql = (
    query: string,
    variables: Record<string, unknown>,
  ): Promise<GraphQLAnswer<unknown>> => {
    const { host, account } = this
    if (host === null || account === null) throw new Error('Kiln has no account yet')
    return host.github.graphql(query, variables, account)
  }
}

declare module '@ember/service' {
  interface Registry {
    host: HostService
  }
}
