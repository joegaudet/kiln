import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { currentURL, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { latticePlanPage, listNode, pageAnswer } from '@kiln/host'
import {
  AccountSwitchHarness,
  ShellHarness,
  StackListHarness,
  StackPageHarness,
} from '@kiln/test-support'
import {
  atWidth,
  callsOf,
  fakeHost,
  resetWidth,
  startKiln,
  withPolish,
} from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { value } from 'kiln/tests/helpers/value'

const STACK = '/stack/joegaudet/ember-lattice'
const PAGE = 'joegaudet/ember-lattice:docs/prd/2026-12-01-lattice-plan/index.html'

/** Stack #142: two pull requests that name no issue, so the stack has no plan. */
const stack142 = () => {
  const stack = { number: 142, size: 2, baseRefName: 'main' }
  return [
    listNode({
      number: 301,
      headRefName: 'b',
      baseRefName: 'a',
      stack,
      stackEntry: { position: 2 },
    }),
    listNode({ number: 300, headRefName: 'a', stack, stackEntry: { position: 1 } }),
  ]
}

module('Acceptance | the stack page (FR-17, FR-18, NFR-8, NFR-9)', function (hooks) {
  setupApplicationTest(hooks)
  hooks.afterEach(() => resetWidth())

  test('a stack whose pull requests link one PRD has the title of the PRD, four tiles and the plan panel (FR-17)', async function () {
    await startKiln(this.owner)
    await visit(`${STACK}/12`)
    const page = new StackPageHarness(ember())

    await page.title.should.equal('Lattice plan')
    await page.overline.should.equal('Stack #12 · 4 pull requests · base main')
    await page.tiles.should.eql([
      'Plan 2 work items',
      'Polish 0 of 4 with rounds',
      'Review 2 of 4 approved',
      'Checks 2 of 4 pass',
    ])
    await page.prs.should.eql(['#231', '#229', '#226', '#224'])
    await page.hasPlanPanel.should.be.true()
    await a11yAuditChecked()
  })

  test('the Polish tile counts the pull requests with rounds (FR-17)', async function () {
    await startKiln(this.owner, withPolish(fakeHost()))
    await visit(`${STACK}/12`)

    await new StackPageHarness(ember()).tiles.should.contain('Polish 2 of 4 with rounds')
    await a11yAuditChecked()
  })

  test('a stack with no plan has the title "Stack #142", and reads no PRD page (FR-17)', async function () {
    const { host } = await startKiln(this.owner, fakeHost(stack142()))
    await visit(`${STACK}/142`)
    const page = new StackPageHarness(ember())

    await page.title.should.equal('Stack #142')
    await page.tiles.should.contain('Plan No plan')
    await page.planMessage.should.equal('The pull requests of this stack link no plan.')
    await value(() => callsOf(host)).should.not.contain('KilnPage joegaudet')
    await a11yAuditChecked()
  })

  test('the plan panel shows each work item of the stack with its requirements and their text from the PRD page (FR-18)', async function () {
    const { host } = await startKiln(this.owner)
    await visit(`${STACK}/12`)
    const page = new StackPageHarness(ember())

    await page.workItems.should.eql([
      'WI-7 Add the virtual package',
      'WI-8 Port the virtualizer tests',
    ])
    await page
      .requirementsOf('WI-8')
      .should.eql([
        'FR-3 The tests of the virtualizer The tests of the old virtualizer pass on the new one.',
        'NFR-1 Fast scroll A scroll of 10,000 rows keeps 60 frames a second.',
      ])
    await page
      .requirementsOf('WI-7')
      .should.eql(['FR-1 A virtual package The grid renders only the rows in view & a buffer.'])
    await value(() => callsOf(host)).should.contain('KilnPage joegaudet')
    await a11yAuditChecked()
  })

  test('a PRD page that GitHub cut is not parsed, and the panel says so (FR-18, FW-4)', async function () {
    const cut = { text: latticePlanPage().slice(0, 400), truncated: true as const }
    await startKiln(this.owner, fakeHost().respond('KilnPage', pageAnswer({ [PAGE]: cut })))
    await visit(`${STACK}/12`)
    const page = new StackPageHarness(ember())

    await page.planMessage.should.equal('The PRD page is too large to read.')
    await page.workItems.should.eql([
      'WI-7 Add the virtual package',
      'WI-8 Port the virtualizer tests',
    ])
    await page.requirementsOf('WI-8').should.eql(['FR-3', 'NFR-1'])
    await a11yAuditChecked()
  })

  test('a PRD page that is not on the default branch shows the IDs of the requirements only (FR-18)', async function () {
    await startKiln(this.owner, fakeHost().respond('KilnPage', pageAnswer({})))
    await visit(`${STACK}/12`)
    const page = new StackPageHarness(ember())

    await page.planMessage.should.equal(
      'Kiln cannot find docs/prd/2026-12-01-lattice-plan/index.html on the default branch.',
    )
    await page.requirementsOf('WI-7').should.eql(['FR-1'])
    await a11yAuditChecked()
  })

  test('a PRD page read that failed is read again on the next visit (FR-18)', async function () {
    const host = fakeHost().respond('KilnPage', new Error('Bad gateway'))
    await startKiln(this.owner, host)
    await visit(`${STACK}/12`)
    const page = new StackPageHarness(ember())
    await page.planMessage.should.equal('Bad gateway')
    await page.requirementsOf('WI-7').should.eql(['FR-1'])

    host.respond('KilnPage', pageAnswer())
    await visit('/')
    await visit(`${STACK}/12`)

    await page
      .requirementsOf('WI-7')
      .should.eql(['FR-1 A virtual package The grid renders only the rows in view & a buffer.'])
    await a11yAuditChecked()
  })

  test('an account switch on the stack page reads the PRD page again for the new account (FR-18)', async function () {
    const host = fakeHost(undefined, ['joegaudet', 'jg-review'])
    await startKiln(this.owner, host)
    await visit(`${STACK}/12`)
    const page = new StackPageHarness(ember())
    await value(() => callsOf(host)).should.contain('KilnPage joegaudet')

    await new AccountSwitchHarness(ember()).select('jg-review')

    await value(() => callsOf(host)).should.contain('KilnPage jg-review')
    await page
      .requirementsOf('WI-7')
      .should.eql(['FR-1 A virtual package The grid renders only the rows in view & a buffer.'])
    await a11yAuditChecked()
  })

  test('a stack that is not in the list says so (FR-17)', async function () {
    await startKiln(this.owner)
    await visit(`${STACK}/99`)
    const page = new StackPageHarness(ember())

    await page.title.should.equal('Stack #99')
    await page.planMessage.should.equal(
      'Kiln has no Stack #99 of joegaudet/ember-lattice in your list.',
    )
    await a11yAuditChecked()
  })

  test('the label of a stack in the list opens its stack page (FR-17)', async function () {
    await startKiln(this.owner)
    await visit('/?view=cards')

    await new StackListHarness(ember()).cards.openStack()

    await value(currentURL).should.equal(`${STACK}/12`)
    await new StackPageHarness(ember()).title.should.equal('Lattice plan')
    await a11yAuditChecked()
  })

  test('at 390 CSS px the stack page has one column and nothing scrolls to the side (NFR-9)', async function () {
    await startKiln(this.owner)
    await visit(`${STACK}/12`)
    await atWidth(390)

    await new ShellHarness(ember()).scrollsSideways.should.be.false()
    await new StackPageHarness(ember()).columns.should.equal(1)
    await a11yAuditChecked()
  })
})
