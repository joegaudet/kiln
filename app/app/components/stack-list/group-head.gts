import type { TOC } from '@ember/component/template-only'
import type { Group } from '@kiln/stacks'
import PlanLine from './plan-line.gts'
import { groupSummary, mergeLineText } from './text.ts'

/** The head of a group in the Cards and the Graph views: the repo, the label, the merge line and the plan line. */
const GroupHead: TOC<{ Args: { group: Group } }> = <template>
  <div class='kiln-group-head'>
    <code class='kiln-repo'>{{@group.repo}}</code>
    <h2 class='kiln-group-label' data-test-kiln-group-label>{{@group.label}}</h2>
    <span class='kiln-muted'>{{groupSummary @group}}</span>
    <span
      class='kiln-merge-line'
      data-ready={{if @group.mergeLine 'true'}}
      data-test-kiln-merge-line
    >{{mergeLineText @group}}</span>
    <PlanLine @group={{@group}} />
  </div>
</template>

export default GroupHead
