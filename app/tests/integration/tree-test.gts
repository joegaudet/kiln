import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render, rerender } from '@ember/test-helpers'
import { tracked } from '@glimmer/tracking'
import { ember } from '@harnessed-ts/ember'
import { GridHarness } from '@ember-lattice/test-support'
import { stack12Nodes } from '@kiln/host'
import { fromListNodes, groupPullRequests, type Group } from '@kiln/stacks'
import Tree from 'kiln/components/stack-list/tree'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { Layout } from 'kiln/enums'

const groupsNow = (): Group[] => groupPullRequests(fromListNodes(stack12Nodes(), new Map())).groups

class State {
  @tracked groups = groupsNow()
}

const grid = () => GridHarness.named(ember(), 'Created pull requests', [], 'treegrid')
const fill = () => document.querySelector('[data-test-kiln-tree]')!.clientWidth

module('Integration | the Tree view', function (hooks) {
  setupRenderingTest(hooks)

  test('on a phone, new groups keep the one column at the width of the Tree', async function (assert) {
    const state = new State()
    await render(
      <template>
        <div style='inline-size: 326px'>
          <Tree @groups={{state.groups}} @label='Created pull requests' @layout={{Layout.Phone}} />
        </div>
      </template>,
    )
    const column = grid().header('Pull request')
    const fills = async (when: string) => {
      const size = await column.width()
      // A scrollbar of the grid can take up to 20 px.
      assert.true(size <= fill() && size >= fill() - 20, `${when}: ${size} px of ${fill()} px`)
    }

    await fills('first')
    state.groups = groupsNow()
    await rerender()
    await fills('with new groups')
    await a11yAuditChecked()
  })
})
