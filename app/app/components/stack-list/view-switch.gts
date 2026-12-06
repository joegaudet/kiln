import Component from '@glimmer/component'
import { ToggleGroup } from '@ember-joinery/ember'
import { View } from 'kiln/enums'

interface ViewSwitchSignature {
  Args: { view: View; onChange: (view: View) => void }
}

/**
 * The switch of the three views (FR-6). The list changes under it, and the switch stays, so the
 * focus stays on the item that the user selected.
 */
export default class ViewSwitch extends Component<ViewSwitchSignature> {
  views = View.values

  /** A click on the selected item gives no value. The list always shows one view. */
  change = (value: string | string[]) => {
    const view = typeof value === 'string' ? View.valueFor(value) : undefined
    if (view !== undefined) this.args.onChange(view)
  }

  <template>
    <div class='kiln-view-switch' data-test-kiln-view-switch>
      <span id='kiln-view-label' class='kiln-muted'>View</span>
      <ToggleGroup
        @type='single'
        @value={{@view.value}}
        @onValueChange={{this.change}}
        @variant='outline'
        @size='sm'
        aria-labelledby='kiln-view-label'
        as |g|
      >
        {{#each this.views as |view|}}
          <g.Item @value={{view.value}}>{{view.label}}</g.Item>
        {{/each}}
      </ToggleGroup>
    </div>
  </template>
}
