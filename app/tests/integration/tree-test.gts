import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render, rerender } from '@ember/test-helpers'
import { tracked } from '@glimmer/tracking'
import { htmlSafe } from '@ember/template'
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
  @tracked layout: Layout = Layout.Wide
  @tracked width = 1024

  get style() {
    return htmlSafe(`inline-size: ${this.width}px`)
  }
}

/** The row of Stack #12 under its repo: row 0 is joegaudet/ember-lattice. */
const STACK_ROW = 1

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

  // Rebuild FR-3: the wide grid and the phone grid share the expanded rows.
  test('a stack that the user collapses at 1,024 CSS px stays collapsed at 390 CSS px', async function () {
    const state = new State()
    await render(
      <template>
        <div style={{state.style}}>
          <Tree @groups={{state.groups}} @label='Created pull requests' @layout={{state.layout}} />
        </div>
      </template>,
    )
    const stack = grid().cell(STACK_ROW, 'pr')
    await stack.text.should.contain('Stack #12')
    await stack.isExpanded.should.equal(true)
    const open = await grid().rowCount()

    await stack.toggleGroup()
    await stack.isExpanded.should.equal(false)
    await grid().rowCount.should.equal(open - 4)

    state.width = 390
    state.layout = Layout.Phone
    await rerender()

    await grid().columnIds.should.deep.equal(['pr'])
    await grid().cell(STACK_ROW, 'pr').isExpanded.should.equal(false)
    await grid().rowCount.should.equal(open - 4)
    // The grid runs its flex pass in a frame after a ResizeObserver callback: should retries.
    // A scrollbar of the grid can take up to 20 px.
    await grid()
      .header('Pull request')
      .width.should.be.above(fill() - 21)
    await grid()
      .header('Pull request')
      .width.should.be.below(fill() + 1)
    await a11yAuditChecked()
  })

  test('a refresh with new groups keeps the collapsed stacks collapsed', async function () {
    const state = new State()
    await render(
      <template>
        <div style={{state.style}}>
          <Tree @groups={{state.groups}} @label='Created pull requests' @layout={{state.layout}} />
        </div>
      </template>,
    )
    await grid().cell(STACK_ROW, 'pr').toggleGroup()
    const collapsed = await grid().rowCount()

    state.groups = groupsNow()
    await rerender()

    await grid().cell(STACK_ROW, 'pr').isExpanded.should.equal(false)
    await grid().rowCount.should.equal(collapsed)
    await a11yAuditChecked()
  })
})
