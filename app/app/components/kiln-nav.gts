import Component from '@glimmer/component'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import type RouterService from '@ember/routing/router-service'
import NavigationMenu, {
  navigationMenuTriggerStyle,
} from '@ember-joinery/ember/components/navigation-menu'
import { Flag } from 'kiln/enums'
import type FlagsService from 'kiln/services/flags'
import type HostService from 'kiln/services/host'

const STICK_ROUTES = new Set(['stick', 'stick-plan'])
const PLAN_ROUTES = new Set(['plans', 'plan'])

/**
 * The nav of Kiln in the bar: the stack list, the plans (FR-19 of the ladders and insights PRD),
 * and the story stick when its flag is on (Kiln Tracker FR-2 and FR-7). With no account, the bar
 * has no nav.
 */
export default class KilnNav extends Component {
  @service declare flags: FlagsService
  @service declare host: HostService
  @service declare router: RouterService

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

  get onStacks(): boolean {
    return !this.onStick && !this.onPlans
  }

  linkStyle = navigationMenuTriggerStyle()

  <template>
    {{#if this.shown}}
      <NavigationMenu @viewport={{false}} aria-label='Kiln' class='kiln-nav' data-no-drag as |n|>
        <n.List>
          <n.Item>
            <LinkTo
              @route='index'
              class={{this.linkStyle}}
              data-test-kiln-nav-link
              {{n.link active=this.onStacks}}
            >Stacks</LinkTo>
          </n.Item>
          <n.Item>
            <LinkTo
              @route='plans'
              class={{this.linkStyle}}
              data-test-kiln-nav-link
              {{n.link active=this.onPlans}}
            >Plans</LinkTo>
          </n.Item>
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
