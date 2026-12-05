import Component from '@glimmer/component'
import { tracked } from '@glimmer/tracking'
import { service } from '@ember/service'
import StackList from 'kiln/components/stack-list/index'
import type { View } from 'kiln/components/stack-list/views'
import type StackListService from 'kiln/services/stack-list'

/** The stack list of the stories: the list of the seeded host, and the view in a field. */
export default class ListStage extends Component<{ Args: { view?: View } }> {
  @service('stack-list') declare stackList: StackListService

  @tracked chosen: View | null = null

  get view(): View {
    return this.chosen ?? this.args.view ?? 'tree'
  }

  setView = (view: View): void => {
    this.chosen = view
  }

  <template>
    <div class='kiln-shell kiln-story'>
      <StackList @state={{this.stackList}} @view={{this.view}} @onViewChange={{this.setView}} />
    </div>
  </template>
}
