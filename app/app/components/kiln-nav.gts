import Component from '@glimmer/component'
import { service } from '@ember/service'
import { hash } from '@ember/helper'
import { LinkTo } from '@ember/routing'
import type RouterService from '@ember/routing/router-service'
import NavigationMenu, {
  navigationMenuTriggerStyle,
} from '@ember-joinery/ember/components/navigation-menu'
import { Flag } from 'kiln/enums'
import type FlagsService from 'kiln/services/flags'
import type HostService from 'kiln/services/host'
import type StackListService from 'kiln/services/stack-list'

const STICK_ROUTES = new Set(['stick', 'stick-plan'])
const PLAN_ROUTES = new Set(['plans', 'plan'])

/**
 * The nav of Kiln in the bar, in the order of the design canvas: the stack list, the review
 * requests (FR-20), the plans (FR-19 of the ladders and insights PRD), the Coder insights of the
 * first repo of the list that has groups (FR-23), and the story stick when its flag is on (Kiln
 * Tracker FR-2 and FR-7). With no account, the bar has no nav.
 */
export default class KilnNav extends Component {
  @service declare flags: FlagsService
  @service declare host: HostService
  @service declare router: RouterService
  @service('stack-list') declare stackList: StackListService

  get shown(): boolean {
    return this.host.ready
  }

  get stickShown(): boolean {
    return this.flags.on(Flag.StoryStick)
  }

  get onStick(): boolean {
    return STICK_ROUTES.has(this.router.currentRouteName ?? '')
  }

  get onPlans(): boolean {
    return PLAN_ROUTES.has(this.router.currentRouteName ?? '')
  }

  get onReviews(): boolean {
    return (
      this.router.currentRouteName === 'index' &&
      this.router.currentRoute?.queryParams['list'] === 'review-requests'
    )
  }

  get onInsights(): boolean {
    return this.router.currentRouteName === 'insights'
  }

  /** The owner and name of the first repo of the list with Coder insights groups, or null. */
  get insightsModels(): string[] | null {
    const repos = new Set(this.stackList.list?.groups.map(group => group.repo) ?? [])
    for (const repo of repos) if (this.stackList.insightsOf(repo).length > 0) return repo.split('/')
    return null
  }

  get onStacks(): boolean {
    return !this.onStick && !this.onPlans && !this.onReviews && !this.onInsights
  }

  linkStyle = navigationMenuTriggerStyle()

  <template>
    {{#if this.shown}}
      <NavigationMenu @viewport={{false}} aria-label='Kiln' class='kiln-nav' data-no-drag as |n|>
        <n.List>
          <n.Item>
            <LinkTo
              @route='index'
              @query={{hash list='created'}}
              class={{this.linkStyle}}
              data-test-kiln-nav-link
              {{n.link active=this.onStacks}}
            >Stacks</LinkTo>
          </n.Item>
          <n.Item>
            <LinkTo
              @route='index'
              @query={{hash list='review-requests'}}
              class={{this.linkStyle}}
              data-test-kiln-nav-link
              {{n.link active=this.onReviews}}
            >Review requests</LinkTo>
          </n.Item>
          <n.Item>
            <LinkTo
              @route='plans'
              class={{this.linkStyle}}
              data-test-kiln-nav-link
              {{n.link active=this.onPlans}}
            >Plans</LinkTo>
          </n.Item>
          {{#if this.insightsModels}}
            <n.Item>
              <LinkTo
                @route='insights'
                @models={{this.insightsModels}}
                class={{this.linkStyle}}
                data-test-kiln-nav-link
                {{n.link active=this.onInsights}}
              >Insights</LinkTo>
            </n.Item>
          {{/if}}
          {{#if this.stickShown}}
            <n.Item>
              <LinkTo
                @route='stick'
                class={{this.linkStyle}}
                data-test-kiln-nav-link
                {{n.link active=this.onStick}}
              >Story stick</LinkTo>
            </n.Item>
          {{/if}}
        </n.List>
      </NavigationMenu>
    {{/if}}
  </template>
}
