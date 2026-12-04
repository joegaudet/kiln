import Route from '@ember/routing/route'
import { service } from '@ember/service'
import { loadList, type LoadedList } from '@kiln/stacks'
import type HostService from 'kiln/services/host'

/** The Created list of the account (FR-5). With no account, the page asks for a sign-in. */
export default class IndexRoute extends Route {
  @service declare host: HostService

  async model(): Promise<LoadedList | null> {
    if (!this.host.ready) return null
    return loadList(this.host.graphql, 'created')
  }
}
