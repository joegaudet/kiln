import Route from '@ember/routing/route'
import { service } from '@ember/service'
import type RouterService from '@ember/routing/router-service'
import type HostService from 'kiln/services/host'

/** Starts the host of the build. After a sign-in, the app goes back to its route (FR-3). */
export default class ApplicationRoute extends Route {
  @service declare host: HostService
  @service declare router: RouterService

  override async beforeModel(): Promise<void> {
    await this.host.start()
    const route = this.host.takeReturn()
    if (route !== null) this.router.replaceWith(route)
  }
}
