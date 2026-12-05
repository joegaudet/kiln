import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { waitForPromise } from '@ember/test-waiters'
import { CannotRead, loadPr, type PrFrame } from '@kiln/pr'
import type HostService from 'kiln/services/host'
import type StackListService from 'kiln/services/stack-list'

/** The pull request of the route: `#/pr/<owner>/<repo>/<number>/<tab>` (DEC-22). */
export interface PrRef {
  owner: string
  repo: string
  number: number
}

/** What the frame offers for a pull request that the account cannot read (FR-9). */
export type Offer = { kind: 'account'; login: string } | { kind: 'install'; url: string }

export interface Problem {
  account: string
  offers: Offer[]
}

const sameRef = (a: PrRef | null, b: PrRef | null) =>
  a !== null && b !== null && a.owner === b.owner && a.repo === b.repo && a.number === b.number

const refOf = (frame: PrFrame): PrRef => ({
  owner: frame.owner,
  repo: frame.name,
  number: frame.pr.number,
})

/**
 * The pull request of the PR frame (FR-9): one query for each pull request and account (NFR-6).
 * A change of tab reads nothing. While the frame reads another pull request, it keeps the last
 * one and is busy. The list gives the restack signal and the head branches, when it has them.
 */
export default class PrFrameService extends Service {
  @service declare host: HostService
  @service('stack-list') declare stackList: StackListService

  /** The pull request that the route asks for. */
  @tracked ref: PrRef | null = null
  /** The last pull request that Kiln read. It can be another one while Kiln reads. */
  @tracked frame: PrFrame | null = null
  /** The account cannot read the pull request of the route. */
  @tracked problem: Problem | null = null
  /** The message of a read that failed for another reason. */
  @tracked error: string | null = null
  @tracked reading = 0

  #account: string | null = null

  get busy(): boolean {
    return this.reading > 0
  }

  /** True when the frame shows the pull request of the route. */
  get current(): boolean {
    return this.frame !== null && sameRef(refOf(this.frame), this.ref)
  }

  /** Shows a pull request. It reads it only when the frame does not have it for this account. */
  open(ref: PrRef): Promise<void> {
    this.ref = ref
    if (this.current && this.#account === this.host.account && this.problem === null)
      return Promise.resolve()
    return waitForPromise(this.#read(ref, this.host.account))
  }

  async #read(ref: PrRef, account: string | null): Promise<void> {
    const repo = `${ref.owner}/${ref.repo}`
    const fromList = this.stackList.memberOf(repo, ref.number)
    this.reading++
    try {
      const { frame } = await loadPr(this.host.graphql, repo, ref.number, {
        heads: this.stackList.headsOf(repo),
        behindBy: fromList?.member.pr.behindBy ?? null,
      })
      if (!sameRef(ref, this.ref) || account !== this.host.account) return
      this.frame = frame
      this.#account = account
      this.problem = null
      this.error = null
      void this.stackList.ensureLinks(repo)
    } catch (error) {
      if (!sameRef(ref, this.ref) || account !== this.host.account) return
      this.frame = null
      if (error instanceof CannotRead) this.problem = await this.#problem(account ?? '')
      else this.error = error instanceof Error ? error.message : String(error)
    } finally {
      this.reading--
    }
  }

  /**
   * The desktop offers the other accounts of gh and of the app. The PWA has one account, and it
   * sees only the repos of the Kiln GitHub App: it links the page where the user installs it.
   */
  async #problem(account: string): Promise<Problem> {
    const others: Offer[] = this.host.accounts
      .filter(other => other.login !== account)
      .map(other => ({ kind: 'account', login: other.login }))
    const url = await this.host.installUrl()
    return { account, offers: url === null ? others : [...others, { kind: 'install', url }] }
  }

  /** No pull request: after a sign-out, the frame of the old account goes. */
  clear(): void {
    this.ref = null
    this.frame = null
    this.problem = null
    this.error = null
    this.#account = null
  }
}

declare module '@ember/service' {
  interface Registry {
    'pr-frame': PrFrameService
  }
}
