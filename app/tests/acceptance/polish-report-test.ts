import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { currentURL, visit } from '@ember/test-helpers'
import { setupToaster } from '@ember-joinery/test-support'
import { ember } from '@harnessed-ts/ember'
import { harnessedReportPage, pageAnswer, PWA } from '@kiln/host'
import { PolishReportHarness, PrFrameHarness } from '@kiln/test-support'
import { fakeClipboard, startKiln } from 'kiln/tests/helpers/kiln'
import { stack5Host } from 'kiln/stories/seed'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { value } from 'kiln/tests/helpers/value'

const PR = '/pr/joegaudet/harnessed/144'
const KB = 'https://joegaudet.com/harnessed/docs/quality'

// #144 of Stack #5 of joegaudet/harnessed: the boards PullRequest and PolishReport of the design
// canvas. Each round has a report page in the quality folder of the knowledge base.
module(
  'Acceptance | the Polish tab of #144 and the polish report of a round (FR-16)',
  function (hooks) {
    setupApplicationTest(hooks)
    setupToaster(hooks)

    test('the Polish tab of #144 shows the ladder of the board, round 3 first', async function () {
      await startKiln(this.owner, stack5Host())
      // The list gives the status of the ladder: the compare call of its last round (FR-15).
      await visit('/')
      await visit(`${PR}/polish`)
      const tab = new PrFrameHarness(ember()).polishTab

      await tab.summary.should.equal('3 rounds · Up to date at a1c9e02 · posted by kiln[bot]')
      await tab.roundCards.should.eql([
        'Round 3 2026-12-06 8.7 from 8.4 +0.3 None open a1c9e02',
        'Round 2 2026-12-05 8.4 from 7.6 +0.8 1 open 8e04b71',
        'Round 1 2026-12-04 7.6 from 6.8 +0.8 3 open 5c1d2aa',
      ])
      await tab.start.should.equal('Start: health 6.8, before round 1.')
      await tab.heading.should.equal('Round 3 of 3')
      await tab.health.should.equal('8.4 → 8.7 +0.3')
      await tab.tally.should.equal('2 · 0 · 0')
      await tab.findings.should.eql([
        'Nit Code quality The timeout 30000 has no name. Use DEFAULT_TIMEOUT. packages/playwright/src/driver.ts:77 Fixed in a1c9e02 Fixed Show in the diff',
        'Nit Code review close does not wait for the trace to flush. packages/playwright/src/driver.ts:103 Fixed in a1c9e02 Fixed Show in the diff',
      ])
      await tab.reportNote.should.equal(
        'The report is in the knowledge base at docs/quality/2026-12-06-feat-playwright-driver, committed with the round.',
      )
      await a11yAuditChecked()
    })

    test('round 2 of #144 counts 2 fixed, 1 accepted and 1 not fixed', async function () {
      await startKiln(this.owner, stack5Host())
      await visit(`${PR}/polish`)
      const tab = new PrFrameHarness(ember()).polishTab

      await tab.openRound(2)

      await tab.heading.should.equal('Round 2 of 3')
      await tab.tally.should.equal('2 · 1 · 1')
      await tab.findings.should.have.length(4)
      await a11yAuditChecked()
    })

    test('"Copy the team link" copies the address of the report in the knowledge base', async function () {
      await startKiln(this.owner, stack5Host())
      const writes = fakeClipboard(this.owner)
      await visit(`${PR}/polish`)

      await new PrFrameHarness(ember()).polishTab.copyTeamLink()

      await value(() => writes).should.eql([`${KB}/2026-12-06-feat-playwright-driver/index.html`])
      await a11yAuditChecked()
    })

    test('"Open the report" opens the report of round 3 in Kiln', async function () {
      await startKiln(this.owner, stack5Host())
      await visit(`${PR}/polish`)

      await new PrFrameHarness(ember()).polishTab.openReport()

      await value(currentURL).should.equal(`${PR}/polish/3`)
      const report = new PolishReportHarness(ember())
      await report.title.should.equal('The polish report of round 3')
      await a11yAuditChecked()
    })

    test('the report page shows the Kiln chrome of the board and the page in a sandboxed frame', async function () {
      await startKiln(this.owner, stack5Host())
      await visit(`${PR}/polish/3`)
      const report = new PolishReportHarness(ember())

      await report.crumbs.should.eql([
        'Stack #5',
        '#144 Add the Playwright driver',
        'Polish',
        'The report of round 3',
      ])
      await report.where.should.equal(
        'polish-once wrote it with the round, and committed it to the knowledge base at docs/quality/2026-12-06-feat-playwright-driver/index.html.',
      )
      await report.rounds.should.eql(['Round 1', 'Round 2', 'Round 3'])
      await report.selectedRound.should.equal('Round 3')
      // The desktop app opens only links to github.com (NFR-1): it shows the address as text.
      await report.knowledgeBaseLink.should.equal(null)
      await report.note.should.equal(
        'Kiln shows the report page in a sandboxed frame with no token. The page comes from the pull request, so Kiln does not trust it.',
      )
      // The frame allows nothing: no script, no same origin, no form and no top navigation.
      await report.frameSandbox.should.equal('')
      await report.frameDocument.should.equal(harnessedReportPage(3))
      await a11yAuditChecked()
    })

    test('in the PWA, "Open in the knowledge base" links the report page under pagesUrl', async function () {
      await startKiln(this.owner, stack5Host(PWA))
      await visit(`${PR}/polish/3`)

      await new PolishReportHarness(ember()).knowledgeBaseLink.should.equal(
        `${KB}/2026-12-06-feat-playwright-driver/index.html`,
      )
      await a11yAuditChecked()
    })

    test('the round switch opens the report of round 1', async function () {
      await startKiln(this.owner, stack5Host())
      await visit(`${PR}/polish/3`)
      const report = new PolishReportHarness(ember())

      await report.openRound(1)

      await value(currentURL).should.equal(`${PR}/polish/1`)
      await report.title.should.equal('The polish report of round 1')
      await report.frameDocument.should.equal(harnessedReportPage(1))
      await a11yAuditChecked()
    })

    test('"Back to the Polish tab" opens the Polish tab of #144', async function () {
      await startKiln(this.owner, stack5Host())
      await visit(`${PR}/polish/2`)

      await new PolishReportHarness(ember()).back()

      await value(currentURL).should.equal(`${PR}/polish`)
      await a11yAuditChecked()
    })

    test('a report page that is not in the knowledge base shows a message and no frame', async function () {
      await startKiln(this.owner, stack5Host().respond('KilnPage', pageAnswer({})))
      await visit(`${PR}/polish/3`)
      const report = new PolishReportHarness(ember())

      await report.message.should.equal(
        'Kiln cannot find docs/quality/2026-12-06-feat-playwright-driver/index.html on the branch of #144.',
      )
      await report.frameSandbox.should.equal(null)
      await a11yAuditChecked()
    })

    test('a round that the ladder does not have shows a message', async function () {
      await startKiln(this.owner, stack5Host())
      await visit(`${PR}/polish/9`)
      const report = new PolishReportHarness(ember())

      await report.message.should.equal('#144 has no polish round 9.')
      await a11yAuditChecked()
    })
  },
)
