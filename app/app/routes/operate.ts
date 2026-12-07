import Route from '@ember/routing/route'
import { service } from '@ember/service'
import type RouterService from '@ember/routing/router-service'
import { Flag } from 'kiln/enums'
import type FlagsService from 'kiln/services/flags'
import type HostService from 'kiln/services/host'
import type OperateService from 'kiln/services/operate'
import type OperatePage from 'kiln/components/operate/index'

export interface OperateModel {
  operate: OperateService
  /** The page of Operate. It loads with the route, so the start of Kiln does not load it (NFR-1). */
  Page: typeof OperatePage
}

/**
 * Operate (Kiln Tracker FR-3), behind the flag tracker.operate. With the flag off, or with no
 * account, the page shows the list.
 */
export default class OperateRoute extends Route<OperateModel | null> {
  @service declare flags: FlagsService
  @service declare host: HostService
  @service declare operate: OperateService
  @service declare router: RouterService

  override async model(): Promise<OperateModel | null> {
    // The flags of the user from the Kiln server, when a link opens this page at the start.
    await this.flags.loading
    if (!this.flags.on(Flag.Operate) || !this.host.ready) {
      void this.router.replaceWith('index')
      return null
    }
    const [{ default: Page }] = await Promise.all([
      import('kiln/components/operate/index'),
      this.operate.load(),
    ])
    return { operate: this.operate, Page }
  }
}
