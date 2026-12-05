import Controller from '@ember/controller'
import { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { View } from 'kiln/enums'
import type HostService from 'kiln/services/host'
import type PwaService from 'kiln/services/pwa'

/** The view of the list is in the URL (FR-6): `?view=cards`. Tree is the first view. */
export default class IndexController extends Controller {
  @service declare host: HostService
  @service declare pwa: PwaService

  queryParams = ['view']

  @tracked view: string = 'tree'

  /** The view to show. An unknown value in the URL shows Tree. */
  get shown(): View {
    return View.valueFor(this.view) ?? View.Tree
  }

  /** No network, or no answer to the refresh of the sign-in: the page says so (FR-4). */
  get offline(): boolean {
    return !this.pwa.online || this.host.offline
  }

  setView = (view: View): void => {
    this.view = view.value
  }
}

declare module '@ember/controller' {
  interface Registry {
    index: IndexController
  }
}
