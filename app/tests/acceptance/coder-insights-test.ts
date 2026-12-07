import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { currentURL, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import {
  FakeHost,
  laddersAnswer,
  linksAnswer,
  listAnswer,
  listNode,
  PWA,
  restackAnswer,
  stack12Nodes,
} from '@kiln/host'
import { CoderInsightsHarness, StackListHarness, TreeHarness } from '@kiln/test-support'
import { atWidth, fakeHost, resetWidth, startKiln } from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { value } from 'kiln/tests/helpers/value'

const SCREEN = '/repo/joegaudet/ember-lattice/insights'

/** Stack #12, and the open insight pull request #250 of the listed group raw-colors-in-css. */
const withInsightPr = () => [
  ...stack12Nodes(),
  listNode({
    number: 250,
    title: 'Coder insights: A raw color in the CSS',
    headRefName: 'insights/raw-colors-in-css',
  }),
]

module('Acceptance | the Coder insights screen (FR-23, FR-25, NFR-8)', function (hooks) {
  setupApplicationTest(hooks)
  hooks.afterEach(() => resetWidth())

  test('links.json with 4 insights shows 4 groups, each with its kind, state, evidence, insight pull request and recurrence (FR-23)', async function () {
    await startKiln(this.owner)
    await visit(SCREEN)
    const screen = new CoderInsightsHarness(ember())

    await screen.title.should.equal('Coder insights of joegaudet/ember-lattice')
    await screen.rows.should.eql([
      {
        title: 'A raw color in the CSS',
        kind: 'Check',
        state: 'Listed',
        evidence: ['#205', '#214', '#221'],
        pr: '',
        recurrence: '',
      },
      {
        title: 'A console.log stays in src',
        kind: 'Check',
        state: 'Merged',
        evidence: ['#212', '#219', '#223', '#230'],
        pr: '#241',
        recurrence: '',
      },
      {
        title: 'A dialog does not return the focus',
        kind: 'Review guide',
        state: 'Measured',
        evidence: ['#188', '#195', '#201', '#226'],
        pr: '#210',
        recurrence:
          'Recurrence: 3 of the 10 polished pull requests before, 1 of the 10 after (−67%)',
      },
      {
        title: 'A test skips the a11y audit',
        kind: 'Rule',
        state: 'Dismissed',
        evidence: ['#190', '#207', '#218'],
        pr: '',
        recurrence: '',
      },
    ])
    await a11yAuditChecked()
  })

  test('#241 merged, and links.json still says Open: the group shows Merged (FR-23)', async function () {
    await startKiln(this.owner)
    await visit(SCREEN)
    const screen = new CoderInsightsHarness(ember())

    await screen.stateOf('A console.log stays in src').should.equal('Merged')
    await a11yAuditChecked()
  })

  test('an open insight pull request of the list shows its group as Open (FR-23)', async function () {
    await startKiln(this.owner, fakeHost(withInsightPr()))
    await visit(SCREEN)
    const screen = new CoderInsightsHarness(ember())

    await screen.stateOf('A raw color in the CSS').should.equal('Open')
    await a11yAuditChecked()
  })

  test('the PWA says "Run Coder insights in the Kiln desktop app" in the place of the Run button (FR-23)', async function () {
    await startKiln(
      this.owner,
      new FakeHost({ capabilities: PWA, accounts: [{ login: 'joegaudet', source: 'app' }] })
        .respond('KilnList', listAnswer(stack12Nodes()))
        .respond('KilnRestack', restackAnswer())
        .respond('KilnLinks', linksAnswer())
        .respond('KilnLadders', laddersAnswer()),
    )
    await visit(SCREEN)
    const screen = new CoderInsightsHarness(ember())

    await screen.runNote.should.equal('Run Coder insights in the Kiln desktop app')
    await a11yAuditChecked()
  })

  test('the desktop app shows no PWA note in the place of the Run button (FR-23)', async function () {
    await startKiln(this.owner)
    await visit(SCREEN)

    await new CoderInsightsHarness(ember()).runNote.should.equal('')
    await a11yAuditChecked()
  })

  test('a repo with a new insight pull request has the badge "1 insight", and it links to the screen (FR-25)', async function () {
    await startKiln(this.owner, fakeHost(withInsightPr()))
    await visit('/?view=cards')
    const list = new StackListHarness(ember())

    // The head of each group of the repo has the badge: Stack #12 and #250.
    await list.insightBadges.should.eql(['1 insight', '1 insight'])
    await list.openInsights()
    await value(currentURL).should.equal(SCREEN)
    await a11yAuditChecked()
  })

  test('the Tree shows the badge on the repo row (FR-25)', async function () {
    await startKiln(this.owner, fakeHost(withInsightPr()))
    await visit('/')

    await new StackListHarness(ember()).insightBadges.should.eql(['1 insight'])
    await a11yAuditChecked()
  })

  test('on a phone, the repo row of the Tree with the badge holds its text (FR-25, NFR-8)', async function () {
    await startKiln(this.owner, fakeHost(withInsightPr()))
    await visit('/')
    await atWidth(390)
    const tree = new TreeHarness(ember())

    await new StackListHarness(ember()).insightBadges.should.eql(['1 insight'])
    await value(() => tree.overflowingRows()).should.eql([])
    await value(() => tree.cutLines()).should.eql([])
    await a11yAuditChecked()
  })

  test('after the user opens the screen, the repo has no badge (FR-25)', async function () {
    await startKiln(this.owner, fakeHost(withInsightPr()))
    await visit(SCREEN)
    await visit('/?view=cards')
    const list = new StackListHarness(ember())

    await list.insightBadges.should.eql([])
    await list.insightLinks.should.eql(['Coder insights', 'Coder insights'])
    await a11yAuditChecked()
  })

  test('a repo with no insight group has no Coder insights link', async function () {
    const other = listNode({ number: 7, repository: { nameWithOwner: 'joegaudet/other' } })
    await startKiln(this.owner, fakeHost([other]))
    await visit('/?view=cards')

    await new StackListHarness(ember()).insightLinks.should.eql([])
    await a11yAuditChecked()
  })
})
