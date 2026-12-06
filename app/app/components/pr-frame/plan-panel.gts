import Component from '@glimmer/component'
import { service } from '@ember/service'
import { Skeleton } from '@ember-joinery/ember'
import type { PrFrame } from '@kiln/pr'
import type { PrLinks } from '@kiln/stacks'
import type StackListService from 'kiln/services/stack-list'
import LinksRows from 'kiln/components/stack-list/links-rows'
import { gapText } from 'kiln/components/stack-list/links-text'

/**
 * The plan panel of the PR frame (FR-9): the links of the pull request to its issue and its
 * plan (FR-7), as the links dialog of the list shows them.
 */
export default class PlanPanel extends Component<{ Args: { frame: PrFrame } }> {
  @service('stack-list') declare stackList: StackListService

  get links(): PrLinks | null {
    return this.stackList.linksOf(this.args.frame.pr)
  }

  get gap(): string {
    const links = this.links
    return links?.gap ? gapText(links.gap, links, this.args.frame.pr.repo) : ''
  }

  <template>
    <aside class='kiln-plan-panel' aria-labelledby='kiln-plan-title' data-test-kiln-plan-panel>
      <h2 id='kiln-plan-title' class='kiln-plan-title'>Plan</h2>
      {{#if this.links}}
        {{#if this.gap}}
          <p class='kiln-links-gap'>{{this.gap}}</p>
        {{/if}}
        <LinksRows @links={{this.links}} />
      {{else}}
        <Skeleton class='kiln-plan-skeleton' />
        <p class='kiln-muted'>Kiln reads the links of the repo.</p>
      {{/if}}
    </aside>
  </template>
}
