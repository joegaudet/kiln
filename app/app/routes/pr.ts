import Route from '@ember/routing/route'
import { service } from '@ember/service'
import type RouterService from '@ember/routing/router-service'
import type HostService from 'kiln/services/host'
import type PrFrameService from 'kiln/services/pr-frame'
import type StackListService from 'kiln/services/stack-list'
import type { PrRef } from 'kiln/services/pr-frame'

/** The tabs of the PR frame in WI-3. Documents and Polish come with WI-5. */
export const TABS = ['conversation', 'commits', 'checks', 'files'] as const
export type Tab = (typeof TABS)[number]

export interface PrModel {
  ref: PrRef
  tab: Tab
}

interface Params {
  owner: string
  repo: string
  number: string
  tab: string
  account?: string | null
}

const isTab = (tab: string): tab is Tab => (TABS as readonly string[]).includes(tab)

/**
 * One pull request in the PR frame (FR-9). The route does not wait for GitHub: the frame keeps
 * the last pull request, busy, until the new one comes. With no account, the list asks for a
 * sign-in. An unknown tab shows Conversation. The query `account` reads the pull request with
 * that account of the host (FR-25).
 */
export default class PrRoute extends Route<PrModel | null> {
  @service declare host: HostService
  @service declare router: RouterService
  @service('pr-frame') declare prFrame: PrFrameService
  @service('stack-list') declare stackList: StackListService

  /** A new account reads the pull request again (FR-25). */
  override queryParams = { account: { refreshModel: true } }

  override model(raw: Record<string, unknown>): PrModel | null {
    const params = raw as unknown as Params
    if (!this.host.ready) {
      this.prFrame.clear()
      void this.router.replaceWith('index')
      return null
    }
    const number = Number(params.number)
    if (!Number.isInteger(number) || number < 1) {
      void this.router.replaceWith('index')
      return null
    }
    const ref = { owner: params.owner, repo: params.repo, number }
    if (!isTab(params.tab)) {
      void this.router.replaceWith('pr', ref.owner, ref.repo, number, 'conversation')
      return null
    }
    // The account of the route reads the pull request, when the host has it.
    const account = params.account
    if (
      account &&
      account !== this.host.account &&
      this.host.accounts.some(a => a.login === account)
    )
      void this.stackList.switchAccount(account)
    void this.prFrame.open(ref)
    return { ref, tab: params.tab }
  }
}
