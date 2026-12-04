import type { TOC } from '@ember/component/template-only'
import { Alert, Empty } from '@ember-joinery/ember'
import type { LoadedList } from '@kiln/stacks'
import Cards from './cards.gts'
import Graph from './graph.gts'
import Tree from './tree.gts'
import ViewSwitch from './view-switch.gts'
import type { View } from './views.ts'

interface StackListSignature {
  Args: { list: LoadedList; view: View; onViewChange: (view: View) => void }
}

const is = (a: string, b: string) => a === b

/** The stack list (FR-5, FR-6): the view switch, the notice, and the groups in one view. */
const StackList: TOC<StackListSignature> = <template>
  <section class='kiln-list' data-view={{@view}} data-test-kiln-stack-list>
    <div class='kiln-list-head'>
      <h1 class='kiln-title' data-test-kiln-title>Stacks</h1>
      <ViewSwitch @view={{@view}} @onChange={{@onViewChange}} />
    </div>
    {{#if @list.notice}}
      <Alert role='status' class='kiln-notice' as |a|>
        <a.Description data-test-kiln-list-notice>{{@list.notice}}</a.Description>
      </Alert>
    {{/if}}
    {{#if @list.groups.length}}
      {{#if (is @view 'cards')}}
        <Cards @groups={{@list.groups}} />
      {{else if (is @view 'graph')}}
        <Graph @groups={{@list.groups}} />
      {{else}}
        <Tree @groups={{@list.groups}} @label='Created pull requests' />
      {{/if}}
    {{else}}
      <Empty class='kiln-empty' data-test-kiln-list-empty as |e|>
        <e.Header>
          <e.Title>You have no open pull requests</e.Title>
          <e.Description>Kiln shows each pull request that you open on GitHub.</e.Description>
        </e.Header>
      </Empty>
    {{/if}}
  </section>
</template>

export default StackList
