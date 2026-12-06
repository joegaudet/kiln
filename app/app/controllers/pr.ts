import Controller from '@ember/controller'
import { tracked } from '@glimmer/tracking'

/**
 * The query of the PR frame (FR-25): the account that reads the pull request, the range of Files
 * changed (for example `?range=c3bbbbb` for the changes of one commit), and the place in it: the
 * file and the line (`44` for the head, `L12` for the base). The route holds them, so Back, a
 * reload, and a fold or an unfold keep them.
 */
export default class PrController extends Controller {
  queryParams = ['account', 'range', 'file', 'line']

  @tracked account: string | null = null
  @tracked range: string | null = null
  @tracked file: string | null = null
  @tracked line: string | null = null
}

declare module '@ember/controller' {
  interface Registry {
    pr: PrController
  }
}
