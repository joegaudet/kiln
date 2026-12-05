import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { currentURL, visit, waitUntil } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { GridHarness } from '@ember-lattice/test-support'
import { FakeHost, linksAnswer, listAnswer, PWA, restackAnswer, stack12Nodes } from '@kiln/host'
import { GitHubError, GitHubErrorKind } from '@kiln/github'
import { PrFrameHarness, StackListHarness } from '@kiln/test-support'
import { callsOf, fakeHost, startKiln, withPrAnswers } from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'

const URL_226 = '/pr/joegaudet/ember-lattice/226/conversation'
const tree = () => GridHarness.named(ember(), 'Created pull requests', [], 'treegrid')
const notFound = () =>
  new GitHubError(
    GitHubErrorKind.GraphQL,
    "Could not resolve to a Repository with the name 'joegaudet/secret'.",
    {
      type: 'NOT_FOUND',
    },
  )

module('Acceptance | the PR frame (FR-9)', function (hooks) {
  setupApplicationTest(hooks)

  test('a click on #226 opens it in place: "2 of 4 in stack #12", and the URL of its Conversation', async function (assert) {
    const { host } = await startKiln(this.owner)
    await visit('/?view=cards')

    await new StackListHarness(ember()).openPr(226)

    assert.strictEqual(currentURL(), URL_226)
    const frame = new PrFrameHarness(ember())
    await frame.title.should.equal('Port the virtualizer test file')
    await frame.number.should.equal('#226')
    await frame.position.should.equal('2 of 4 in stack #12')
    await frame.branches.should.equal(
      'joegaudet wants to merge 4 commits into virtual/package from virtual/port-tests',
    )
    // The same signals as the row of the list: #226 is two commits behind #224.
    await frame.signals.should.eql(['Approved', 'Checks pass', 'Needs restack', 'Ready'])
    await frame.tabs.should.eql(['Conversation 2', 'Commits 4', 'Checks 4', 'Files changed 7'])
    await frame.selectedTab.should.equal('Conversation 2')
    await frame.rail.should.eql([
      '4/4 #231 Add row pinning to the virtualizer',
      '3/4 #229 Measure rows with ResizeObserver',
      '2/4 #226 Port the virtualizer test file',
      '1/4 #224 Add the virtual package',
    ])
    await frame.railCurrent.should.equal('#226')
    await frame.plan.should.eql([
      ['Issue', 'LAT-42 from the description: "Fixes LAT-42"'],
      ['Work item', 'WI-8 Port the virtualizer tests in the PRD Lattice plan'],
      ['Covers', 'FR-3, NFR-1'],
      ['Decisions', 'DEC-2'],
      ['ADRs', 'ADR-0003 Port the tests first'],
      ['Project', 'https://linear.app/workbench/project/lattice'],
    ])
    await a11yAuditChecked()
    // One query for the frame (NFR-6). The list had read the links of the repo.
    assert.deepEqual(callsOf(host).slice(-1), ['KilnPr joegaudet'])
  })

  test('#229 in the rail replaces #226, and Back shows #226 again', async function (assert) {
    await startKiln(this.owner)
    await visit(URL_226)
    const frame = new PrFrameHarness(ember())

    await frame.selectInRail(229)

    assert.strictEqual(currentURL(), '/pr/joegaudet/ember-lattice/229/conversation')
    await frame.title.should.equal('Measure rows with ResizeObserver')
    await frame.railCurrent.should.equal('#229')
    await frame.back()
    assert.strictEqual(currentURL(), URL_226)
    await frame.title.should.equal('Port the virtualizer test file')
  })

  // Rebuild FR-9: a new open stops the read of the last pull request, and its late answer
  // does not show.
  test('#229 while #226 loads stops the read of #226, and the frame shows #229', async function (assert) {
    const { host } = await startKiln(this.owner)
    await visit('/pr/joegaudet/ember-lattice/224/conversation')
    const frame = new PrFrameHarness(ember())
    await frame.title.should.equal('Add the virtual package')
    const release = host.hold('KilnPr', vars => vars['number'] === 226)

    const toward226 = frame.selectInRail(226)
    await waitUntil(() =>
      host.calls.some(c => c.operation === 'KilnPr' && c.variables['number'] === 226),
    )
    // The frame keeps #224 while it reads #226.
    await frame.title.should.equal('Add the virtual package')
    await frame.selectInRail(229)
    await toward226
    release()

    assert.deepEqual(host.stopped, ['KilnPr'])
    assert.strictEqual(currentURL(), '/pr/joegaudet/ember-lattice/229/conversation')
    await frame.title.should.equal('Measure rows with ResizeObserver')
    await frame.railCurrent.should.equal('#229')
    await a11yAuditChecked()
  })

  test('the rail keeps the tab: Commits of #226 goes to Commits of #224', async function (assert) {
    await startKiln(this.owner)
    await visit('/pr/joegaudet/ember-lattice/226/commits')
    const frame = new PrFrameHarness(ember())
    await frame.selectedTab.should.equal('Commits 4')

    await frame.selectInRail(224)

    assert.strictEqual(currentURL(), '/pr/joegaudet/ember-lattice/224/commits')
  })

  test('a tab is a link of the route, and Back with no last view goes to the list', async function (assert) {
    await startKiln(this.owner)
    await visit(URL_226)
    const frame = new PrFrameHarness(ember())

    await frame.openTab('Checks')
    assert.strictEqual(currentURL(), '/pr/joegaudet/ember-lattice/226/checks')
    await frame.selectedTab.should.equal('Checks 4')
    await frame.back()
    assert.strictEqual(currentURL(), URL_226)
    await frame.back()
    assert.strictEqual(currentURL(), '/')
  })

  test('Enter on a pull request of the Tree opens it in the PR frame', async function (assert) {
    await startKiln(this.owner)
    await visit('/')

    await tree().cell(4, 'review').focus()
    await tree().cell(4, 'review').press('Enter')

    assert.strictEqual(currentURL(), URL_226)
  })

  test('the desktop offers the other accounts for a pull request that the account cannot read', async function (assert) {
    const host = fakeHost(stack12Nodes(), ['joegaudet', 'jg-review']).respond(
      'KilnPr',
      notFound(),
      'joegaudet',
    )
    await startKiln(this.owner, host)

    await visit(URL_226)

    const frame = new PrFrameHarness(ember())
    await frame.problem.should.equal('The account joegaudet cannot read this pull request.')
    await frame.offers.should.eql(['Use jg-review'])
    await a11yAuditChecked()
    await frame.press('Use jg-review')
    // jg-review gets the answer of each account.
    await frame.title.should.equal('Port the virtualizer test file')
    assert.deepEqual(
      callsOf(host).filter(call => call.startsWith('KilnPr')),
      ['KilnPr joegaudet', 'KilnPr jg-review'],
    )
    // The route holds the account (FR-25).
    assert.strictEqual(currentURL(), `${URL_226}?account=jg-review`)
  })

  test('the route holds the account: a link with an account reads the pull request with it (FR-25)', async function (assert) {
    const host = fakeHost(stack12Nodes(), ['joegaudet', 'jg-review'])
    await startKiln(this.owner, host)

    await visit(`${URL_226}?account=jg-review`)

    await new PrFrameHarness(ember()).title.should.equal('Port the virtualizer test file')
    assert.deepEqual(
      callsOf(host).filter(call => call.startsWith('KilnPr')),
      ['KilnPr jg-review'],
    )
  })

  test('the PWA offers Install Kiln on this repo', async function () {
    const host = withPrAnswers(
      new FakeHost({ capabilities: PWA, accounts: [{ login: 'joegaudet', source: 'app' }] })
        .respond('KilnList', listAnswer(stack12Nodes()))
        .respond('KilnRestack', restackAnswer())
        .respond('KilnLinks', linksAnswer()),
    ).respond('KilnPr', notFound())
    host.installUrl = async () => 'https://github.com/apps/kiln'
    await startKiln(this.owner, host)

    await visit('/pr/joegaudet/secret/1/conversation')

    const frame = new PrFrameHarness(ember())
    await frame.problem.should.equal('The account joegaudet cannot read this pull request.')
    await frame.linkOf('Install Kiln on this repo').should.equal('https://github.com/apps/kiln')
  })
})
