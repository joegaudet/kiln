import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { waitForPromise } from '@ember/test-waiters'
import {
  createRefresher,
  knownKeys,
  LinksCache,
  loadLinks,
  loadList,
  planLines,
  prLinks,
  type Group,
  type LoadedList,
  type Member,
  type PlanLine,
  type PrLinks,
  type PullRequest,
  type Refresher,
  type RepoLinks,
} from '@kiln/stacks'
import type ClockService from 'kiln/services/clock'
import type HostService from 'kiln/services/host'

/**
 * The Created list of the account, and its refresh (FR-5): when the window gets the focus, each
 * 60 seconds while the page is visible, and with Refresh. A read that fails keeps the last list.
 * After the list, the links of its repos (FR-7): a repo is read again after 15 minutes, or with
 * Refresh (NFR-6).
 */
export default class StackListService extends Service {
  @service declare host: HostService
  @service declare clock: ClockService

  @tracked list: LoadedList | null = null
  /** The message of the last read that failed, or null. */
  @tracked error: string | null = null
  /** The time of the last read that worked, in ms. */
  @tracked updatedAt: number | null = null

  /** The links of each repo of the list, by owner/name. */
  @tracked repoLinks: Map<string, RepoLinks> = new Map()
  /** The pull request of the links dialog, or null. */
  @tracked linksOpen: { member: Member; group: Group } | null = null

  #refresher: Refresher | null = null
  #unlisten: (() => void) | null = null
  #links = new LinksCache()
  /** Refresh reads the links again, with the list. */
  #forceLinks = false

  /** Reads the list of the account. An answer for an account that is not current is dropped. */
  load = async (): Promise<void> => {
    const account = this.host.account
    const forceLinks = this.#forceLinks
    this.#forceLinks = false
    try {
      const list = await waitForPromise(loadList(this.host.graphql, 'created'))
      if (account !== this.host.account) return
      this.list = list
      this.error = null
      this.updatedAt = this.clock.clock.now()
    } catch (error) {
      if (account !== this.host.account) return
      this.error = error instanceof Error ? error.message : String(error)
      return
    }
    await waitForPromise(this.#readLinks(account, forceLinks))
  }

  /** Reads the links of the repos that are new, old, or failed. A failed read shows no chip. */
  async #readLinks(account: string | null, force: boolean): Promise<void> {
    const repos = [...new Set(this.list?.groups.map(group => group.repo) ?? [])]
    const now = this.clock.clock.now()
    const due = force ? repos : this.#links.due(repos, now)
    if (due.length === 0) return
    const read = await loadLinks(this.host.graphql, due)
    if (account !== this.host.account) return
    this.#links.put(read, now)
    this.repoLinks = this.#links.all()
  }

  /** The issue keys of the links files. */
  get linkKeys(): Set<string> {
    return knownKeys(this.repoLinks.values())
  }

  /** The chips of a pull request, or null while the links of its repo are not read. */
  linksOf = (pr: PullRequest): PrLinks | null =>
    prLinks(pr, this.repoLinks.get(pr.repo), this.linkKeys)

  /** The plan line of a group. */
  planOf = (group: Group): PlanLine[] =>
    planLines(group.members.map(member => this.linksOf(member.pr)))

  openLinks = (member: Member, group: Group): void => {
    this.linksOpen = { member, group }
  }

  closeLinks = (): void => {
    this.linksOpen = null
  }

  /** The Refresh button. It reads the links again too. */
  refreshNow = (): void => {
    this.#forceLinks = true
    if (this.#refresher) this.#refresher.refreshNow()
    else void this.load()
  }

  #forgetLinks(): void {
    this.#links.clear()
    this.repoLinks = new Map()
    this.linksOpen = null
  }

  /** The list of another account. The list of the old account goes at once. */
  async useAccount(login: string): Promise<void> {
    if (login === this.host.account) return
    this.host.account = login
    this.list = null
    this.error = null
    this.updatedAt = null
    this.#forgetLinks()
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
    this.#forgetLinks()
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
