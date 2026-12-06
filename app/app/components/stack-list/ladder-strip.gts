import type { TOC } from '@ember/component/template-only'
import { Badge } from '@ember-joinery/ember'
import { htmlSafe } from '@ember/template'
import type { Member } from '@kiln/stacks'

const hasLadder = (member: Member) => member.signals.polish.rounds > 0
const roundOf = (index: number) => index + 1
const healthOf = (health: number | null) => health ?? '?'
/** The height of a bar in px: the health, on a scale of 0 to 100, from 4 px to 40 px. */
const barStyle = (health: number | null) =>
  htmlSafe(`block-size: ${4 + Math.round((Math.min(100, Math.max(0, health ?? 0)) * 36) / 100)}px`)

/**
 * The ladder strip of a card (FR-14 and FR-15 of the ladders and insights PRD): one mark for each
 * rung with its health, the health of the first and the last round, and the mark Stale or
 * Restacked. A stale ladder also shows a dashed due round. A pull request with no ladder has no
 * strip (FR-13). Joinery and Lattice have no bar strip of this size, so the bars are plain CSS.
 */
const LadderStrip: TOC<{ Args: { member: Member } }> = <template>
  {{#if (hasLadder @member)}}
    {{#let @member.signals.polish as |ladder|}}
      <div class='kiln-ladder' data-value={{ladder.value}} data-test-kiln-ladder-strip>
        <span class='kiln-ladder-title'>Polish ladder</span>
        <ol class='kiln-ladder-rungs' aria-label='Rounds of #{{@member.pr.number}}'>
          {{#each ladder.healths as |health index|}}
            <li class='kiln-rung' data-test-kiln-rung>
              <span class='kiln-rung-bar' style={{barStyle health}} aria-hidden='true'></span>
              <span>Round {{roundOf index}}: {{healthOf health}}</span>
            </li>
          {{/each}}
          {{#if ladder.due}}
            <li class='kiln-rung kiln-rung-due' data-test-kiln-ladder-due>
              <span class='kiln-rung-bar' aria-hidden='true'></span>
              <span>Due</span>
            </li>
          {{/if}}
        </ol>
        {{#if ladder.healthText}}
          <span>Health <b data-test-kiln-ladder-health>{{ladder.healthText}}</b></span>
        {{/if}}
        {{#if ladder.mark}}
          <Badge
            @variant='outline'
            class='kiln-ladder-mark'
            data-test-kiln-ladder-mark
          >{{ladder.mark}}</Badge>
        {{/if}}
      </div>
    {{/let}}
  {{/if}}
</template>

export default LadderStrip
