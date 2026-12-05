import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { GridHarness } from '@ember-lattice/test-support'
import { ShellHarness, StackListHarness } from '@kiln/test-support'
import { atWidth, resetWidth, startKiln } from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'

const VIEWS = ['tree', 'cards', 'graph'] as const

module('Acceptance | the phone layout of the list (FR-24)', function (hooks) {
  setupApplicationTest(hooks)
  hooks.afterEach(() => resetWidth())

  for (const view of VIEWS) {
    test(`at 390 CSS px, the ${view} view has the phone layout, and nothing scrolls to the side`, async function (assert) {
      await startKiln(this.owner)
      await visit(`/?view=${view}`)
      await atWidth(390)
      const list = new StackListHarness(ember())

      await list.layout.should.equal('phone')
      assert.false(await new ShellHarness(ember()).scrollsSideways(), 'no sideways scroll')
      await list.prs.count.should.equal(4)
      await a11yAuditChecked()
    })

    test(`at 466 CSS px (the cover screen of the iPhone Duo), each pull request of the ${view} view takes three lines`, async function (assert) {
      await startKiln(this.owner)
      await visit(`/?view=${view}`)
      await atWidth(466)
      const list = new StackListHarness(ember())

      await list.layout.should.equal('phone')
      const lines = await list.prs.map(pr => pr.lineCount())
      assert.deepEqual(lines, [3, 3, 3, 3])
      assert.false(await new ShellHarness(ember()).scrollsSideways(), 'no sideways scroll')
    })
  }

  test('on a phone, the one column of the Tree fills the width, also after a refresh', async function (assert) {
    await startKiln(this.owner)
    await visit('/')
    await atWidth(390)
    const list = new StackListHarness(ember())
    const column = GridHarness.named(ember(), 'Created pull requests', [], 'treegrid').header(
      'Pull request',
    )
    const fills = async (when: string) => {
      const tree = await list.treeWidth()
      const size = await column.width()
      // A scrollbar of the grid can take up to 20 px.
      assert.true(size <= tree && size >= tree - 20, `${when}: ${size} px of ${tree} px`)
    }

    await fills('first')
    await list.refresh()
    await fills('after a refresh')
    await atWidth(360)
    await fills('at 360 px')
    await a11yAuditChecked()
  })

  test('the phone layout shows only the signals with something to say', async function (assert) {
    await startKiln(this.owner)
    await visit('/?view=cards')
    await atWidth(390)
    const prs = await new StackListHarness(ember()).prs.all()

    // #231 is up to date, so its restack signal does not show. #226 needs a restack.
    assert.deepEqual(await prs[0]!.shownSignals(), ['Review required', 'Checks run', 'Draft'])
    assert.deepEqual(await prs[2]!.shownSignals(), [
      'Approved',
      'Checks pass',
      'Needs restack',
      'Ready',
    ])
    assert.deepEqual(await prs[0]!.signals(), [
      'Review required',
      'Checks run',
      'Up to date',
      'Draft',
    ])
  })

  test('at 1,280 CSS px, the list has the wide layout', async function () {
    await startKiln(this.owner)
    await visit('/')
    await atWidth(1280)

    await new StackListHarness(ember()).layout.should.equal('wide')
  })
})
