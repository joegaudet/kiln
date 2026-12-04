import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { currentURL, visit } from '@ember/test-helpers'
import type Owner from '@ember/owner'
import { ember } from '@harnessed-ts/ember'
import { GridHarness } from '@ember-lattice/test-support'
import { FakeHost, listAnswer, listNode, restackAnswer, stack12Nodes } from '@kiln/host'
import type { ListNode } from '@kiln/github'
import { StackListHarness } from '@kiln/test-support'
import type HostService from 'kiln/services/host'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'

/** Kiln with a desktop host of one gh account, and the recorded answers of the list. */
async function useHost(
  owner: Owner,
  nodes: ListNode[] = stack12Nodes(),
  behindBy: Record<string, number> = { 'virtual/port-tests': 2 },
): Promise<FakeHost> {
  const fake = new FakeHost({ accounts: [{ login: 'joegaudet', source: 'gh' }] })
    .respond('KilnList', listAnswer(nodes))
    .respond('KilnRestack', restackAnswer(behindBy))
  await (owner.lookup('service:host') as HostService).use(fake)
  return fake
}

const tree = () => GridHarness.named(ember(), 'Created pull requests', [], 'treegrid')

module('Acceptance | the stack list', function (hooks) {
  setupApplicationTest(hooks)

  test('the Tree view shows stack #12 top first, with its merge line (FR-5, FR-6)', async function (assert) {
    const fake = await useHost(this.owner)

    await visit('/')

    const list = new StackListHarness(ember())
    await list.shownView.should.equal('tree')
    await list.selectedView.should.equal('Tree')
    // The repo, the group, then the pull requests top first.
    await tree().rowCount.should.equal(6)
    await tree().cell(0, 'pr').text.should.contain('joegaudet/ember-lattice')
    await tree().cell(1, 'pr').text.should.contain('Stack #12')
    await tree().cell(1, 'pr').text.should.contain('Ready to merge: #224')
    await tree().cell(2, 'pr').text.should.contain('#231')
    await tree().cell(5, 'pr').text.should.contain('#224')
    await tree().cell(2, 'pr').level.should.equal(3)
    await tree().cell(1, 'pr').isExpanded.should.be.true()
    await tree().cell(3, 'review').text.should.contain('Review required')
    await tree().cell(3, 'checks').text.should.contain('Checks fail')
    await tree().cell(4, 'restack').text.should.contain('Needs restack')
    await tree().cell(2, 'state').text.should.contain('Draft')
    await tree().cell(5, 'state').text.should.contain('Ready')
    await a11yAuditChecked()
    // One account, two queries: the list and the restack need. This reads the fake, not the page.
    assert.deepEqual(
      fake.calls.map(c => `${c.operation} ${c.account}`),
      ['KilnList joegaudet', 'KilnRestack joegaudet'],
    )
  })

  test('Cards shows the same groups, puts the view in the URL, and keeps the focus on the switch (FR-6)', async function (assert) {
    await useHost(this.owner)
    await visit('/')
    const list = new StackListHarness(ember())

    await list.selectView('Cards')

    await list.shownView.should.equal('cards')
    await list.selectedView.should.equal('Cards')
    await list.focusedView.should.equal('Cards')
    await list.cards.count.should.equal(1)
    await list.cards.label.should.equal('Stack #12')
    await list.cards.mergeLine.should.equal('Ready to merge: #224')
    await list.cards.numbers.should.eql(['#231', '#229', '#226', '#224'])
    await list.cards
      .signals(229)
      .should.eql(['Review required', 'Checks fail', 'Up to date', 'Ready'])
    // The router state, not the page.
    assert.strictEqual(currentURL(), '/?view=cards')
    await a11yAuditChecked()
  })

  test('a link with the view graph opens the Graph view (FR-6)', async function () {
    await useHost(this.owner)

    await visit('/?view=graph')

    const list = new StackListHarness(ember())
    await list.shownView.should.equal('graph')
    await list.selectedView.should.equal('Graph')
    await list.lanes.label.should.equal('Stack #12')
    await list.lanes.numbers.should.eql(['#231', '#229', '#226', '#224'])
    await list.lanes.nodeCount.should.equal(4)
    await list.lanes.signals(226).should.eql(['Approved', 'Checks pass', 'Needs restack', 'Ready'])
    await a11yAuditChecked()
  })

  test('a list with no stack data shows branch chains and the notice (FR-5)', async function () {
    const nodes = stack12Nodes().map(node => ({ ...node, stack: undefined, stackEntry: undefined }))
    await useHost(this.owner, nodes)

    await visit('/?view=cards')

    const list = new StackListHarness(ember())
    await list.notice.should.equal('GitHub sent no stack data. The groups come from the branches.')
    await list.cards.label.should.equal('Branch chain')
    await a11yAuditChecked()
  })

  test('a single pull request is one row under its repo, with no group row', async function () {
    await useHost(this.owner, [listNode({ number: 7, title: 'Fix the docs' })])

    await visit('/')

    await tree().rowCount.should.equal(2)
    await tree().cell(1, 'pr').text.should.contain('Fix the docs')
    await tree().cell(1, 'pr').level.should.equal(2)
    await a11yAuditChecked()
  })

  test('an empty list says so', async function () {
    await useHost(this.owner, [])

    await visit('/')

    const list = new StackListHarness(ember())
    await list.emptyText.should.contain('You have no open pull requests')
    await a11yAuditChecked()
  })
})
