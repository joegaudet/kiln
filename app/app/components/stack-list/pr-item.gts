import type { TOC } from '@ember/component/template-only'
import { LinkTo } from '@ember/routing'
import { GroupKind, type Group, type Member } from '@kiln/stacks'
import LadderStrip from './ladder-strip.gts'
import LinksChips from './links-chips.gts'
import Signal from './signal.gts'
import { positionOf, prModels } from './text.ts'

/** A single pull request has no position. */
const inStack = (group: Group) => group.kind !== GroupKind.Single

/**
 * One pull request of a group, as a card of the design canvas: the position on the rail, the
 * title and number, the four signals, the link chips (FR-7) with the requirements that the work
 * items cover, and the polish ladder (FR-14, FR-15). The title opens the PR frame (FR-9).
 * The rail marker is a plain span: the Joinery Badge is a chip, and the board draws a box.
 */
const PrItem: TOC<{
  Args: { member: Member; group: Group; compact?: boolean }
  Element: HTMLLIElement
}> = <template>
  <li
    class='kiln-pr {{unless (inStack @group) "kiln-pr-single"}}'
    data-green={{if @member.green 'true'}}
    data-test-kiln-pr
    ...attributes
  >
    {{#if (inStack @group)}}
      <span class='kiln-pos'>{{positionOf @member @group}}</span>
    {{/if}}
    <article class='kiln-pr-card'>
      <div class='kiln-pr-head-row'>
        <h3 class='kiln-pr-heading-text'>
          <LinkTo
            @route='pr'
            @models={{prModels @member.pr}}
            class='kiln-pr-title'
            data-test-kiln-pr-title
          >{{@member.pr.title}}
            <span
              class='kiln-pr-number'
              data-test-kiln-pr-number
            >#{{@member.pr.number}}</span></LinkTo>
        </h3>
        <span class='kiln-signals'>
          <Signal @member={{@member}} @kind='review' />
          <Signal @member={{@member}} @kind='checks' />
          <Signal @member={{@member}} @kind='restack' />
          <Signal @member={{@member}} @kind='state' />
        </span>
      </div>
      <div class='kiln-pr-meta' data-test-kiln-pr-meta>
        <LinksChips @member={{@member}} @group={{@group}} />
      </div>
      {{! A lane row of the Graph is 56 px: it has no room for the ladder. }}
      {{#unless @compact}}
        <LadderStrip @member={{@member}} />
      {{/unless}}
    </article>
  </li>
</template>

export default PrItem
