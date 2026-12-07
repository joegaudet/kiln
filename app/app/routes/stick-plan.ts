import Route from '@ember/routing/route'
import { service } from '@ember/service'
import type RouterService from '@ember/routing/router-service'
import { Flag } from 'kiln/enums'
import type FlagsService from 'kiln/services/flags'
import type HostService from 'kiln/services/host'
import type StackListService from 'kiln/services/stack-list'

/** The repo and the folder of the plan in its knowledge base: prd/<plan>. */
export interface StickPlanModel {
  repo: string
  plan: string
}

interface Params {
  owner: string
  repo: string
  plan: string
}

/**
 * The story stick of one plan (Kiln Tracker FR-7). The page reads the links of the repo when the
 * list did not read them, and reads them again after 15 minutes, as the list does. With the flag
 * off, or with no account, the page shows the list.
 */
export default class StickPlanRoute extends Route<StickPlanModel | null> {
  @service declare flags: FlagsService
  @service declare host: HostService
  @service declare router: RouterService
  @service('stack-list') declare stackList: StackListService

  override async model(raw: Record<string, unknown>): Promise<StickPlanModel | null> {
    // The flags of the user from the Kiln server, when a link opens this page at the start.
    await this.flags.loading
    if (!this.flags.on(Flag.StoryStick) || !this.host.ready) {
      void this.router.replaceWith('index')
      return null
    }
    const params = raw as unknown as Params
    const repo = `${params.owner}/${params.repo}`
    await this.stackList.ensureLinks(repo)
    return { repo, plan: params.plan }
  }
}
