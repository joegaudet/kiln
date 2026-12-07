import type { TOC } from '@ember/component/template-only'
import { Card } from '@ember-joinery/ember'
import type { Group } from '@kiln/stacks'
import GroupHead from './group-head.gts'
import PrItem from './pr-item.gts'
import RailFoot from './rail-foot.gts'

/** The Cards view (FR-6): one card for each group, with its pull requests top first. */
const Cards: TOC<{ Args: { groups: Group[] } }> = <template>
  <div class='kiln-cards'>
    {{#each @groups key='key' as |group|}}
      <Card class='kiln-card' data-test-kiln-stack-card as |c|>
        <c.Header><GroupHead @group={{group}} /></c.Header>
        <c.Content>
          <ol class='kiln-prs'>
            {{#each group.members key='pr.id' as |member|}}
              <PrItem @member={{member}} @group={{group}} />
            {{/each}}
          </ol>
          <RailFoot @group={{group}} />
        </c.Content>
      </Card>
    {{/each}}
  </div>
</template>

export default Cards
