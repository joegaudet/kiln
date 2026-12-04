import type { TOC } from '@ember/component/template-only'
import { Empty } from '@ember-joinery/ember'
import StackList from 'kiln/components/stack-list/index'
import type IndexController from 'kiln/controllers/index'
import type StackListService from 'kiln/services/stack-list'

/** The Created list. With no account, the page asks for a sign-in (WI-1: FR-2 and FR-3). */
const IndexTemplate: TOC<{
  Args: { model: StackListService | null; controller: IndexController }
}> = <template>
  {{#if @model}}
    <StackList
      @state={{@model}}
      @view={{@controller.shown}}
      @onViewChange={{@controller.setView}}
    />
  {{else}}
    <section class='kiln-list'>
      <h1 class='kiln-title' data-test-kiln-title>Stacks</h1>
      <Empty class='kiln-empty' as |e|>
        <e.Header>
          <e.Title>Kiln has no account yet</e.Title>
          <e.Description>Sign in to see your stacks.</e.Description>
        </e.Header>
      </Empty>
    </section>
  {{/if}}
</template>

export default IndexTemplate
