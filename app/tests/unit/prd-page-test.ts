import { module, test } from 'qunit'
import { latticePlanPage } from '@kiln/host'
import { parsePrdPage } from 'kiln/prd-page'

module('Unit | the cards of a PRD page (FR-18)', function () {
  test('reads each article.req: the ID, the title with no ID, and the first paragraph', function (assert) {
    const cards = parsePrdPage(latticePlanPage())

    assert.deepEqual([...cards.reqs.keys()], ['FR-1', 'FR-3', 'NFR-1'])
    assert.deepEqual(cards.reqs.get('FR-1'), {
      id: 'FR-1',
      title: 'A virtual package',
      text: 'The grid renders only the rows in view & a buffer.',
      reqs: [],
    })
  })

  test('reads each article.work: the ID, the title and the requirements of data-reqs', function (assert) {
    const cards = parsePrdPage(latticePlanPage())

    assert.deepEqual(cards.work.get('WI-8'), {
      id: 'WI-8',
      title: 'Port the virtualizer tests',
      text: 'The work of WI-8.',
      reqs: ['FR-3', 'NFR-1'],
    })
  })

  test('reads each article.decision: the ID, the title with no ID, and the first paragraph (FR-19)', function (assert) {
    const cards = parsePrdPage(latticePlanPage())

    assert.deepEqual([...cards.decisions.keys()], ['DEC-2'])
    assert.deepEqual(cards.decisions.get('DEC-2'), {
      id: 'DEC-2',
      title: 'Port the tests first',
      text: 'The old tests show what the new virtualizer must do.',
      reqs: ['FR-3'],
    })
  })

  test('runs no script of the page, and gives no card for a page with no cards', function (assert) {
    const cards = parsePrdPage('<script>window.prdRan = true</script><p>Hello</p>')

    assert.false('prdRan' in window)
    assert.strictEqual(cards.reqs.size, 0)
    assert.strictEqual(cards.work.size, 0)
  })
})
