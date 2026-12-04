import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { settled, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { GitHubError, type ListNode } from '@kiln/github'
import { listAnswer, listNode, stack12Nodes } from '@kiln/host'
import { StackListHarness } from '@kiln/test-support'
import { callsOf, fakeHost, startKiln } from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'

/** The first read gives stack #12. Each later read gives `later`, or throws it. */
function hostThatChanges(later: ListNode[] | Error) {
  let reads = 0
  return fakeHost().respond('KilnList', () => {
    reads++
    if (reads === 1) return listAnswer(stack12Nodes())
    if (later instanceof Error) throw later
    return listAnswer(later)
  })
}

const withNewPr = () => [...stack12Nodes(), listNode({ number: 41, title: 'Add the docs' })]

module('Acceptance | the refresh of the list (FR-5)', function (hooks) {
  setupApplicationTest(hooks)

  test('Refresh reads the list again', async function () {
    await startKiln(this.owner, hostThatChanges(withNewPr()))
    await visit('/?view=cards')
    const list = new StackListHarness(ember())
    await list.cards.count.should.equal(1)

    await list.refresh()

    await list.cards.count.should.equal(2)
    await a11yAuditChecked()
  })

  test('the list says when Kiln read it', async function () {
    await startKiln(this.owner)

    await visit('/')

    await new StackListHarness(ember()).updated.should.match(/^Updated at \d{1,2}:\d{2}/)
  })

  test('the focus of the window reads the list again', async function () {
    await startKiln(this.owner, hostThatChanges(withNewPr()))
    await visit('/?view=cards')

    window.dispatchEvent(new FocusEvent('focus'))
    await settled()

    await new StackListHarness(ember()).cards.count.should.equal(2)
  })

  test('each 60 seconds, the list reads again while the page is visible', async function (assert) {
    const { host, clock } = await startKiln(this.owner, hostThatChanges(withNewPr()))
    await visit('/?view=cards')
    const list = new StackListHarness(ember())

    clock.tick(59_999)
    await settled()
    await list.cards.count.should.equal(1)

    clock.tick(1)
    await settled()
    await list.cards.count.should.equal(2)
    assert.strictEqual(callsOf(host).filter(call => call.startsWith('KilnList')).length, 2)
  })

  test('a read that fails keeps the list and says why', async function () {
    await startKiln(
      this.owner,
      hostThatChanges(new GitHubError('network', 'GitHub did not answer')),
    )
    await visit('/?view=cards')
    const list = new StackListHarness(ember())

    await list.refresh()

    await list.error.should.equal('The list did not refresh: GitHub did not answer')
    await list.cards.label.should.equal('Stack #12')
    await a11yAuditChecked()
  })

  test('a first read that fails says why, and Refresh tries again', async function () {
    let reads = 0
    const host = fakeHost().respond('KilnList', () => {
      reads++
      if (reads === 1) throw new GitHubError('auth', 'Bad credentials', { status: 401 })
      return listAnswer(stack12Nodes())
    })
    await startKiln(this.owner, host)
    await visit('/?view=cards')
    const list = new StackListHarness(ember())
    await list.error.should.equal('Kiln could not read the list: Bad credentials')
    await a11yAuditChecked()

    await list.refresh()

    await list.cards.label.should.equal('Stack #12')
  })
})
