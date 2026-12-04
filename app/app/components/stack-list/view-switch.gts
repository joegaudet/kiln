import Component from '@glimmer/component'
import { ToggleGroup } from '@ember-joinery/ember'
import { VIEW_LABELS, VIEWS, type View } from './views.ts'

interface ViewSwitchSignature {
  Args: { view: View; onChange: (view: View) => void }
}

const labelOf = (view: View) => VIEW_LABELS[view]

/**
 * The switch of the three views (FR-6). The list changes under it, and the switch stays, so the
 * focus stays on the item that the user selected.
 */
export default class ViewSwitch extends Component<ViewSwitchSignature> {
  views = VIEWS

  /** A click on the selected item gives no value. The list always shows one view. */
  change = (value: string | string[]) => {
    if (typeof value === 'string' && (VIEWS as readonly string[]).includes(value))
      this.args.onChange(value as View)
  }

  <template>
    <div class='kiln-view-switch' data-test-kiln-view-switch>
      <span id='kiln-view-label' class='kiln-muted'>View</span>
      <ToggleGroup
        @type='single'
        @value={{@view}}
        @onValueChange={{this.change}}
        @variant='outline'
        @size='sm'
        aria-labelledby='kiln-view-label'
        as |g|
      >
        {{#each this.views as |view|}}
          <g.Item @value={{view}}>{{labelOf view}}</g.Item>
        {{/each}}
      </ToggleGroup>
    </div>
  </template>
}
