import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { waitForPromise } from '@ember/test-waiters'
import { createRefresher, loadList, type LoadedList, type Refresher } from '@kiln/stacks'
import type ClockService from 'kiln/services/clock'
import type HostService from 'kiln/services/host'

/**
 * The Created list of the account, and its refresh (FR-5): when the window gets the focus, each
 * 60 seconds while the page is visible, and with Refresh. A read that fails keeps the last list.
 */
export default class StackListService extends Service {
  @service declare host: HostService
  @service declare clock: ClockService

  @tracked list: LoadedList | null = null
  /** The message of the last read that failed, or null. */
  @tracked error: string | null = null
  /** The time of the last read that worked, in ms. */
  @tracked updatedAt: number | null = null

  #refresher: Refresher | null = null
  #unlisten: (() => void) | null = null

  /** Reads the list of the account. An answer for an account that is not current is dropped. */
  load = async (): Promise<void> => {
    const account = this.host.account
    try {
      const list = await waitForPromise(loadList(this.host.graphql, 'created'))
      if (account !== this.host.account) return
      this.list = list
      this.error = null
      this.updatedAt = this.clock.clock.now()
    } catch (error) {
      if (account !== this.host.account) return
      this.error = error instanceof Error ? error.message : String(error)
    }
  }

  /** The Refresh button. */
  refreshNow = (): void => {
    if (this.#refresher) this.#refresher.refreshNow()
    else void this.load()
  }

  /** The list of another account. The list of the old account goes at once. */
  async useAccount(login: string): Promise<void> {
    if (login === this.host.account) return
    this.host.account = login
    this.list = null
    this.error = null
    this.updatedAt = null
    await this.load()
  }

  /** Starts the refresh. Each call after the first does nothing. */
  start(): void {
    if (this.#refresher) return
    const refresher = createRefresher({
      clock: this.clock.clock,
      isVisible: () => document.visibilityState !== 'hidden',
      refresh: () => void this.load(),
    })
    const onVisibility = () => refresher.visibilityChanged()
    const onFocus = () => refresher.focused()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onFocus)
    this.#unlisten = () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onFocus)
    }
    refresher.start()
    this.#refresher = refresher
  }

  /** No list and no refresh: the page has no account. */
  clear(): void {
    this.stop()
    this.list = null
    this.error = null
    this.updatedAt = null
  }

  stop(): void {
    this.#refresher?.stop()
    this.#refresher = null
    this.#unlisten?.()
    this.#unlisten = null
  }

  override willDestroy(): void {
    this.stop()
    super.willDestroy()
  }
}

declare module '@ember/service' {
  interface Registry {
    'stack-list': StackListService
  }
}
