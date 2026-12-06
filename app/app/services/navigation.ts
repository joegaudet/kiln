import Service, { service } from '@ember/service'
import type RouterService from '@ember/routing/router-service'
import type Transition from '@ember/routing/transition'
import config from 'kiln/config/environment'

/**
 * Back in the PR frame (FR-9): it shows the last view again, with its tab, its pull request or
 * the view of the list. With no last view in this page, it shows the list.
 *
 * The service keeps the URLs of the views since the page loaded. A move to the URL before the
 * current one is a move back, from Back or from the browser. With hash URLs, Back is the back of
 * the browser, so the history of the browser stays the same as the views. A test has no browser
 * history (the location `none`), so there Back moves to the URL before.
 */
export default class NavigationService extends Service {
  @service declare router: RouterService

  #urls: string[] = []
  #started = false

  /** Starts to keep the views. The application route calls it before the first view. */
  start(): void {
    if (this.#started) return
    this.#started = true
    this.router.on('routeDidChange', this.#changed)
  }

  #changed = (_transition: Transition): void => {
    const url = this.router.currentURL
    if (url === null) return
    const urls = this.#urls
    if (urls.at(-1) === url) return
    if (urls.at(-2) === url) urls.pop()
    else urls.push(url)
  }

  /** True when the page has a last view. */
  get hasLastView(): boolean {
    return this.#urls.length > 1
  }

  back = (): void => {
    const last = this.#urls.at(-2)
    if (last === undefined) void this.router.transitionTo('index')
    else if (config.locationType === 'hash') window.history.back()
    else void this.router.transitionTo(last)
  }

  override willDestroy(): void {
    if (this.#started) this.router.off('routeDidChange', this.#changed)
    super.willDestroy()
  }
}

declare module '@ember/service' {
  interface Registry {
    navigation: NavigationService
  }
}
