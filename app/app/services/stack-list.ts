import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { waitForPromise } from '@ember/test-waiters'
import type RouterService from '@ember/routing/router-service'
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
import type RailwayService from 'kiln/services/railway'

/**
 * The Created list of the account, and its refresh (FR-5): when the window gets the focus, each
 * 60 seconds while the page is visible, and with Refresh. A read that fails keeps the last list.
 * After the list, the links of its repos (FR-7): a repo is read again after 15 minutes, or with
 * Refresh (NFR-6).
 */
export default class StackListService extends Service {
  @service declare host: HostService
  @service declare clock: ClockService
  @service declare router: RouterService
  @service declare railway: RailwayService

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
    await waitForPromise(Promise.all([this.#readLinks(account, forceLinks), this.railway.load()]))
  }

  /** Reads the links of the repos that are new, old, or failed. A failed read shows no chip. */
  async #readLinks(account: string | null, force: boolean): Promise<void> {
    const repos = [...new Set(this.list?.groups.map(group => group.repo) ?? [])]
    await this.#readLinksOf(repos, account, force)
  }

  /**
   * The links of the repo of a pull request that the PR frame shows (FR-7 in the plan panel),
   * when the list did not read them. A repo is read again after 15 minutes, as in the list.
   */
  ensureLinks = (repo: string): Promise<void> =>
    waitForPromise(this.#readLinksOf([repo], this.host.account, false))

  async #readLinksOf(repos: string[], account: string | null, force: boolean): Promise<void> {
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

  /** The member of the list and its group for a pull request, or null when the list has none. */
  memberOf = (repo: string, number: number): { member: Member; group: Group } | null => {
    for (const group of this.list?.groups ?? []) {
      if (group.repo !== repo) continue
      const member = group.members.find(member => member.pr.number === number)
      if (member) return { member, group }
    }
    return null
  }

  /** The pull request of each head branch of a repo in the list: a restack names it (FR-10). */
  headsOf = (repo: string): Map<string, number> =>
    new Map(
      (this.list?.groups ?? [])
        .filter(group => group.repo === repo)
        .flatMap(group => group.members.map(member => [member.pr.head, member.pr.number] as const)),
    )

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

  /**
   * The list of another account. On the PR frame, the route holds the account (FR-25): the route
   * switches, and reads its pull request again for the new account (FR-9).
   */
  async useAccount(login: string): Promise<void> {
    if (login === this.host.account) return
    if (this.router.currentRouteName === 'pr') {
      await this.router.replaceWith({ queryParams: { account: login } })
      return
    }
    await this.switchAccount(login)
  }

  /** Uses another account for the lists. The list of the old account goes at once. */
  async switchAccount(login: string): Promise<void> {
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
      // With 100 points or less, only Refresh reads the list (NFR-6).
      canRefresh: () => !this.host.pointsLow,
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
