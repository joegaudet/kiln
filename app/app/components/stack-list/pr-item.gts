import type { TOC } from '@ember/component/template-only'
import { LinkTo } from '@ember/routing'
import { Badge } from '@ember-joinery/ember'
import { GroupKind, type Group, type Member } from '@kiln/stacks'
import LadderStrip from './ladder-strip.gts'
import LinksChips from './links-chips.gts'
import Signal from './signal.gts'
import { positionOf, prModels } from './text.ts'

/** A single pull request has no position. */
const inStack = (group: Group) => group.kind !== GroupKind.Single

/**
 * One pull request of a group in the Cards and the Graph views: its position, its title, its
 * number and head branch, the link chips (FR-7), the four signals and the ladder strip (FR-14). The title opens the pull
 * request in the PR frame (FR-9).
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
      <LinkTo
        @route='pr'
        @models={{prModels @member.pr}}
        class='kiln-pr-title'
        data-test-kiln-pr-title
      >
        {{@member.pr.title}}
      </LinkTo>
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
    <LadderStrip @member={{@member}} />
  </li>
</template>

export default PrItem
