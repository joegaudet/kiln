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

/**
 * The nav of Kiln in the bar: the stack list, the story stick, the issues, Insights and Operate, each when
 * its flag is on (Kiln Tracker FR-2, FR-3, FR-7 and WI-13). With one page, the bar has no nav.
 */
export default class KilnNav extends Component {
  @service declare flags: FlagsService
  @service declare host: HostService
  @service declare router: RouterService

  get stick(): boolean {
    return this.flags.on(Flag.StoryStick)
  }

  get operate(): boolean {
    return this.flags.on(Flag.Operate)
  }

  get issues(): boolean {
    return this.flags.on(Flag.Issues)
  }

  get cycles(): boolean {
    return this.flags.on(Flag.Cycles)
  }

  get shown(): boolean {
    return this.host.ready && (this.stick || this.operate || this.issues || this.cycles)
  }

  get onCycles(): boolean {
    return this.router.currentRouteName === 'cycles'
  }

  get onIssues(): boolean {
    return this.router.currentRouteName === 'issues'
  }

  get onStick(): boolean {
    return STICK_ROUTES.has(this.router.currentRouteName ?? '')
  }

  get onOperate(): boolean {
    return this.router.currentRouteName === 'operate'
  }

  get onStacks(): boolean {
    return !this.onStick && !this.onOperate && !this.onIssues && !this.onCycles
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
          {{#if this.stick}}
            <n.Item>
              <LinkTo
                @route='stick'
                class={{this.linkStyle}}
                data-test-kiln-nav-link
                {{n.link active=this.onStick}}
              >Story stick</LinkTo>
            </n.Item>
          {{/if}}
          {{#if this.issues}}
            <n.Item>
              <LinkTo
                @route='issues'
                class={{this.linkStyle}}
                data-test-kiln-nav-link
                {{n.link active=this.onIssues}}
              >Issues</LinkTo>
            </n.Item>
          {{/if}}
          {{#if this.cycles}}
            <n.Item>
              <LinkTo
                @route='cycles'
                class={{this.linkStyle}}
                data-test-kiln-nav-link
                {{n.link active=this.onCycles}}
              >Insights</LinkTo>
            </n.Item>
          {{/if}}
          {{#if this.operate}}
            <n.Item>
              <LinkTo
                @route='operate'
                class={{this.linkStyle}}
                data-test-kiln-nav-link
                {{n.link active=this.onOperate}}
              >Operate</LinkTo>
            </n.Item>
          {{/if}}
        </n.List>
      </NavigationMenu>
    {{/if}}
  </template>
}
