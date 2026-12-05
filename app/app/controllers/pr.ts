import Controller from '@ember/controller'
import { tracked } from '@glimmer/tracking'

/**
 * The query of the PR frame: the range of Files changed, for example `?range=c3bbbbb` for the
 * changes of one commit (FR-11, FR-12). The route holds it, so Back and a reload keep it (FR-25).
 */
export default class PrController extends Controller {
  queryParams = ['range']

  @tracked range: string | null = null
}

declare module '@ember/controller' {
  interface Registry {
    pr: PrController
  }
}
