import type { TOC } from '@ember/component/template-only'
import { Badge } from '@ember-joinery/ember'
import type { Group, Member } from '@kiln/stacks'
import LinksChips from './links-chips.gts'
import Signal from './signal.gts'
import { positionOf } from './text.ts'

/** A single pull request has no position. */
const inStack = (group: Group) => group.kind !== 'single'

/**
 * One pull request of a group in the Cards and the Graph views: its position, its title, its
 * number and head branch, the link chips (FR-7), and the four signals. The title opens the pull request on GitHub until
 * the PR frame comes (WI-3).
 */
const PrItem: TOC<{ Args: { member: Member; group: Group }; Element: HTMLLIElement }> = <template>
  <li
    class='kiln-pr {{unless (inStack @group) "kiln-pr-single"}}'
    data-green={{if @member.green 'true'}}
    data-test-kiln-pr
    ...attributes
  >
    {{#if (inStack @group)}}
      <Badge @variant='secondary' class='kiln-pos'>{{positionOf @member @group}}</Badge>
    {{/if}}
    <span class='kiln-pr-text'>
      <a
        class='kiln-pr-title'
        href={{@member.pr.url}}
        target='_blank'
        rel='noopener noreferrer'
        data-test-kiln-pr-title
      >
        {{@member.pr.title}}
      </a>
      <span class='kiln-muted' data-test-kiln-pr-meta>
        <span data-test-kiln-pr-number>#{{@member.pr.number}}</span>
        ·
        {{@member.pr.head}}
      </span>
      <LinksChips @member={{@member}} @group={{@group}} />
    </span>
    <span class='kiln-signals'>
      <Signal @member={{@member}} @kind='review' />
      <Signal @member={{@member}} @kind='checks' />
      <Signal @member={{@member}} @kind='restack' />
      <Signal @member={{@member}} @kind='state' />
    </span>
  </li>
</template>

export default PrItem
