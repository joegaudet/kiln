import Component from '@glimmer/component'
import { tracked } from '@glimmer/tracking'
import { service } from '@ember/service'
import { on } from '@ember/modifier'
import { fn } from '@ember/helper'
import { LinkTo } from '@ember/routing'
import { Badge, Button, Empty, Icon, Skeleton, Tabs } from '@ember-joinery/ember'
import { ArrowLeft } from 'lucide'
import type { PrFrame } from '@kiln/pr'
import { isGreen, signalsOf, type Member } from '@kiln/stacks'
import type RouterService from '@ember/routing/router-service'
import type HostService from 'kiln/services/host'
import type NavigationService from 'kiln/services/navigation'
import type PrFrameService from 'kiln/services/pr-frame'
import type { Offer } from 'kiln/services/pr-frame'
import type StackListService from 'kiln/services/stack-list'
import type { PrModel } from 'kiln/routes/pr'
import Signal from 'kiln/components/stack-list/signal'
import { frameLayoutFor, watchWidth, type FrameLayout } from 'kiln/components/stack-list/layout'
import { prModels } from 'kiln/components/stack-list/text'
import Checks from './checks.gts'
import Commits from './commits.gts'
import Conversation from './conversation.gts'
import Files from './files.gts'
import PlanPanel from './plan-panel.gts'
import StackRail from './rail.gts'

interface TabItem {
  id: string
  name: string
  count: number
  models: [string, string, number, string]
}

const isTab = (tab: TabItem, id: string) => tab.id === id
const commitsText = (count: number) => `${count} ${count === 1 ? 'commit' : 'commits'}`
const isAccount = (offer: Offer) => offer.kind === 'account'
const loginOf = (offer: Offer) => (offer.kind === 'account' ? offer.login : '')
const urlOf = (offer: Offer) => (offer.kind === 'install' ? offer.url : '')
const STATE_WORDS = { MERGED: 'Merged', CLOSED: 'Closed' } as const
const stateWord = (frame: PrFrame) => (frame.state === 'OPEN' ? null : STATE_WORDS[frame.state])

/**
 * The PR frame (FR-9): one pull request in place, in the same window. The header has the title,
 * the number, the head and base, the state, the place in the stack and the four signals. The
 * tabs of WI-3 are Conversation, Commits, Checks and Files changed: each tab is a link of the
 * route, so Back and a reload keep it. The stack rail and the plan panel are next to the page.
 */
export default class PrFrameView extends Component<{
  Args: { model: PrModel; range?: string | null | undefined }
}> {
  @service('pr-frame') declare prFrame: PrFrameService
  @service('stack-list') declare stackList: StackListService
  @service declare host: HostService
  @service declare navigation: NavigationService
  @service declare router: RouterService

  @tracked layout: FrameLayout = 'desktop'

  setWidth = (width: number): void => {
    this.layout = frameLayoutFor(width)
  }

  get frame(): PrFrame | null {
    return this.prFrame.frame
  }

  /** The four signals, on the pull request of the answer with the restack need of the list. */
  get member(): Member | null {
    const frame = this.frame
    if (frame === null) return null
    return {
      pr: frame.pr,
      signals: signalsOf(frame.pr),
      green: isGreen(frame.pr),
      depth: 0,
      parent: null,
    }
  }

  get tabs(): TabItem[] {
    const frame = this.frame
    if (frame === null) return []
    const tab = (id: string, name: string, count: number): TabItem => ({
      id,
      name,
      count,
      models: prModels(frame.pr, id),
    })
    return [
      tab('conversation', 'Conversation', frame.counts.conversation),
      tab('commits', 'Commits', frame.counts.commits),
      tab('checks', 'Checks', frame.counts.checks),
      tab('files', 'Files changed', frame.counts.files),
    ]
  }

  get problemText(): string {
    const problem = this.prFrame.problem
    if (problem !== null) return `The account ${problem.account} cannot read this pull request.`
    const error = this.prFrame.error
    const ref = this.prFrame.ref
    return error === null || ref === null ? '' : `Kiln could not read #${ref.number}: ${error}`
  }

  useAccount = (login: string): void => {
    void this.stackList.useAccount(login)
  }

  get range(): string | null {
    return this.args.range ?? null
  }

  /** The range menu of Files changed: the route holds the range (FR-25). */
  setRange = (range: string): void => {
    void this.router.transitionTo({ queryParams: { range: range === 'all' ? null : range } })
  }

  /** Try again after a read that failed. */
  retry = (): void => {
    const ref = this.prFrame.ref
    if (ref !== null) void this.prFrame.open(ref)
  }

  <template>
    <section
      class='kiln-pr-frame'
      aria-busy={{if this.prFrame.busy 'true' 'false'}}
      aria-labelledby='kiln-pr-frame-heading'
      data-layout={{this.layout}}
      data-test-kiln-pr-frame
      {{watchWidth this.setWidth}}
    >
      <div class='kiln-pr-top'>
        <Button
          @variant='ghost'
          @size='sm'
          data-test-kiln-pr-frame-back
          {{on 'click' this.navigation.back}}
        ><Icon @icon={{ArrowLeft}} />Back</Button>
      </div>
      {{#if this.problemText}}
        <Empty class='kiln-pr-problem' as |e|>
          <e.Header>
            <e.Title id='kiln-pr-frame-heading' data-test-kiln-pr-frame-problem>
              {{this.problemText}}
            </e.Title>
          </e.Header>
          <e.Content>
            {{#if this.prFrame.problem}}
              {{#each this.prFrame.problem.offers as |offer|}}
                {{#if (isAccount offer)}}
                  <Button
                    @variant='outline'
                    data-test-kiln-pr-frame-offer
                    {{on 'click' (fn this.useAccount (loginOf offer))}}
                  >Use {{loginOf offer}}</Button>
                {{else}}
                  <Button
                    @as='a'
                    href={{urlOf offer}}
                    target='_blank'
                    rel='noopener noreferrer'
                    data-test-kiln-pr-frame-offer
                  >Install Kiln on this repo</Button>
                {{/if}}
              {{/each}}
            {{else}}
              <Button @variant='outline' {{on 'click' this.retry}}>Try again</Button>
            {{/if}}
          </e.Content>
        </Empty>
      {{else if this.frame}}
        <div class='kiln-pr-layout'>
          <StackRail @frame={{this.frame}} @tab={{@model.tab}} />
          <div class='kiln-pr-main'>
            <header class='kiln-pr-head'>
              <p class='kiln-muted kiln-pr-crumb'>
                <span>{{this.frame.pr.repo}}</span>
                {{#if this.frame.positionText}}
                  ·
                  <span data-test-kiln-pr-frame-position>{{this.frame.positionText}}</span>
                {{/if}}
              </p>
              <h1 id='kiln-pr-frame-heading' class='kiln-pr-heading'>
                <span data-test-kiln-pr-frame-title>{{this.frame.pr.title}}</span>
                <span
                  class='kiln-muted'
                  data-test-kiln-pr-frame-number
                >#{{this.frame.pr.number}}</span>
              </h1>
              <p class='kiln-pr-sub' data-test-kiln-pr-frame-branches>
                {{#if (stateWord this.frame)}}
                  <Badge @variant='secondary' data-test-kiln-pr-frame-state>{{stateWord
                      this.frame
                    }}</Badge>
                {{/if}}
                {{this.frame.pr.author}}
                wants to merge
                {{commitsText this.frame.counts.commits}}
                into
                <code>{{this.frame.pr.base}}</code>
                from
                <code>{{this.frame.pr.head}}</code>
              </p>
              {{#if this.member}}
                <span class='kiln-signals'>
                  <Signal @member={{this.member}} @kind='review' />
                  <Signal @member={{this.member}} @kind='checks' />
                  <Signal @member={{this.member}} @kind='restack' />
                  <Signal @member={{this.member}} @kind='state' />
                </span>
              {{/if}}
            </header>
            <Tabs @value={{@model.tab}} @activationMode='manual' @name='pr' as |t|>
              <div {{t.list variant='line'}} class='kiln-pr-tabs' aria-label='Pull request'>
                {{#each this.tabs key='id' as |tab|}}
                  <LinkTo @route='pr' @models={{tab.models}} {{t.trigger value=tab.id}}>
                    {{tab.name}}
                    <Badge @variant='secondary' class='kiln-count'>{{tab.count}}</Badge>
                  </LinkTo>
                {{/each}}
              </div>
              {{#each this.tabs key='id' as |tab|}}
                <t.Content @value={{tab.id}} class='kiln-pr-panel'>
                  {{#if (isTab tab 'conversation')}}
                    <Conversation @frame={{this.frame}} />
                  {{else if (isTab tab 'commits')}}
                    <Commits @frame={{this.frame}} />
                  {{else if (isTab tab 'checks')}}
                    <Checks @frame={{this.frame}} />
                  {{else}}
                    <Files
                      @frame={{this.frame}}
                      @range={{this.range}}
                      @layout={{this.layout}}
                      @onRange={{this.setRange}}
                    />
                  {{/if}}
                </t.Content>
              {{/each}}
            </Tabs>
          </div>
          <PlanPanel @frame={{this.frame}} />
        </div>
      {{else}}
        <div class='kiln-pr-loading'>
          <h1 id='kiln-pr-frame-heading' class='kiln-muted'>Kiln reads the pull request.</h1>
          <Skeleton class='kiln-pr-skeleton' />
          <Skeleton class='kiln-pr-skeleton' />
        </div>
      {{/if}}
    </section>
  </template>
}
