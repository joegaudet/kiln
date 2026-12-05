import Route from '@ember/routing/route'
import { service } from '@ember/service'
import type HostService from 'kiln/services/host'
import type StackListService from 'kiln/services/stack-list'

/** The Created list of the account (FR-5). With no account, the page asks for a sign-in. */
export default class IndexRoute extends Route {
  @service declare host: HostService
  @service('stack-list') declare stackList: StackListService

  async model(): Promise<StackListService | null> {
    if (!this.host.ready) {
      // After a sign-out: the list of the old account goes, and its refresh stops.
      this.stackList.clear()
      return null
    }
    if (this.stackList.list === null) await this.stackList.load()
    this.stackList.start()
    return this.stackList
  }

  override deactivate(): void {
    this.stackList.stop()
  }
}
