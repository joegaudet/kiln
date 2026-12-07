import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { currentURL, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import {
  laddersAnswer,
  latticeDocs,
  latticePlanPage,
  linksAnswer,
  notebookLinks,
  notebookNodes,
  notebookPolish,
  pageAnswer,
  stack12Nodes,
  type FakeHost,
} from '@kiln/host'
import {
  AccountSwitchHarness,
  PlanPageHarness,
  ShellHarness,
  StickPlansHarness,
} from '@kiln/test-support'
import { callsOf, fakeHost, startKiln, withPolish } from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { value } from 'kiln/tests/helpers/value'

const NOTEBOOK = '/plan/joegaudet/ember-lattice/prd/2026-11-03-notebook-export-jobs'
const LATTICE = '/plan/joegaudet/ember-lattice/prd/2026-12-01-lattice-plan'

/** Stack #12 and Stack #40, ember-lattice with the notebook plan, and a round on each of #401-#405. */
function notebookHost(nodes = [...stack12Nodes(), ...notebookNodes()]): FakeHost {
  const { tree, rest } = notebookPolish()
  const heads = nodes.map(node => node.headRefOid)
  const host = fakeHost(nodes)
    .respond('KilnLinks', linksAnswer({ 'joegaudet/ember-lattice': latticeDocs(notebookLinks()) }))
    .respond('KilnLadders', laddersAnswer(Object.fromEntries(heads.map(head => [head, tree]))))
  for (const [operation, answer] of rest) host.respond(operation, answer)
  return host
}

module('Acceptance | the Plan page (FR-19, NFR-8)', function () {
  module('the Plan page', function (hooks) {
    setupApplicationTest(hooks)

    test('the bar has the link Plans, with no flag (FR-19)', async function () {
      await startKiln(this.owner)
      await visit('/')
      const shell = new ShellHarness(ember())

      await shell.nav.should.eql(['Stacks', 'Plans', 'Review requests'])
      await shell.navCurrent.should.equal('Stacks')
      await a11yAuditChecked()
    })

    test('a PRD with 5 work items, opened from Plans, shows 5 work items, each with its pull requests and ladders (FR-19)', async function () {
      await startKiln(this.owner, notebookHost())
      await visit('/')
      const shell = new ShellHarness(ember())

      await shell.openNav('Plans')
      await value(currentURL).should.equal('/plans')
      await shell.navCurrent.should.equal('Plans')
      await new StickPlansHarness(ember()).open('Notebook export jobs')

      await value(currentURL).should.equal(NOTEBOOK)
      await shell.navCurrent.should.equal('Plans')
      const page = new PlanPageHarness(ember())
      await page.title.should.equal('Notebook export jobs')
      await page.items.should.eql([
        { title: 'WI-1 The export job', prs: ['#401'], ladders: 1 },
        { title: 'WI-2 The job queue', prs: ['#402'], ladders: 1 },
        { title: 'WI-3 The PDF writer', prs: ['#403'], ladders: 1 },
        { title: 'WI-4 The CSV writer', prs: ['#404'], ladders: 1 },
        { title: 'WI-5 The export dialog', prs: ['#405'], ladders: 1 },
      ])
      await a11yAuditChecked()
    })

    test('a work item with two pull requests shows both, and a pull request with no round shows no ladder (FR-19)', async function () {
      await startKiln(this.owner, withPolish(fakeHost()))
      await visit(LATTICE)
      const page = new PlanPageHarness(ember())

      await page.title.should.equal('Lattice plan')
      await page.items.should.eql([
        { title: 'WI-7 Add the virtual package', prs: ['#224'], ladders: 0 },
        { title: 'WI-8 Port the virtualizer tests', prs: ['#229', '#226'], ladders: 2 },
      ])
      await a11yAuditChecked()
    })

    test('a work item with no pull request says so (FR-19)', async function () {
      const nodes = notebookNodes().filter(node => node.number !== 405)
      await startKiln(this.owner, notebookHost(nodes))
      await visit(NOTEBOOK)
      const item = await new PlanPageHarness(ember()).item('WI-5')

      await item.prs.should.eql([])
      await item.empty.should.equal('No pull request')
      await a11yAuditChecked()
    })

    test('a pull request of a work item opens in the PR frame (FR-19)', async function () {
      await startKiln(this.owner, notebookHost())
      await visit(NOTEBOOK)

      await (await new PlanPageHarness(ember()).item('WI-3')).openPr()

      await value(currentURL).should.equal('/pr/joegaudet/ember-lattice/403/conversation')
      await a11yAuditChecked()
    })

    test('the requirements table shows each requirement of the PRD page with its work items and pull requests (FR-19)', async function () {
      const { host } = await startKiln(this.owner, withPolish(fakeHost()))
      await visit(LATTICE)
      const page = new PlanPageHarness(ember())

      await page.requirements.should.eql([
        'FR-1 A virtual package WI-7 #224',
        'FR-3 The tests of the virtualizer WI-8 #229 #226',
        'NFR-1 Fast scroll WI-8 #229 #226',
      ])
      await page.prdMessage.should.equal('')
      await value(() => callsOf(host)).should.contain('KilnPage joegaudet')
      await a11yAuditChecked()
    })

    test('the decisions show each decision of the PRD page (FR-19)', async function () {
      await startKiln(this.owner)
      await visit(LATTICE)

      await new PlanPageHarness(ember()).decisions.should.eql(['DEC-2 Port the tests first'])
      await a11yAuditChecked()
    })

    test('a PRD page that GitHub cut shows no requirements and no decisions, and says so (FR-19)', async function () {
      const cut = { text: latticePlanPage().slice(0, 400), truncated: true as const }
      const page = 'joegaudet/ember-lattice:docs/prd/2026-12-01-lattice-plan/index.html'
      await startKiln(this.owner, fakeHost().respond('KilnPage', pageAnswer({ [page]: cut })))
      await visit(LATTICE)
      const plan = new PlanPageHarness(ember())

      await plan.prdMessage.should.equal('The PRD page is too large to read.')
      await plan.requirements.should.eql([])
      await plan.decisions.should.eql([])
      await plan.items.should.eql([
        { title: 'WI-7 Add the virtual package', prs: ['#224'], ladders: 0 },
        { title: 'WI-8 Port the virtualizer tests', prs: ['#229', '#226'], ladders: 0 },
      ])
      await a11yAuditChecked()
    })

    test('an account switch on the Plan page reads the PRD page again for the new account (FR-19)', async function () {
      const host = fakeHost(undefined, ['joegaudet', 'jg-review'])
      await startKiln(this.owner, host)
      await visit(LATTICE)

      await new AccountSwitchHarness(ember()).select('jg-review')

      await value(() => callsOf(host)).should.contain('KilnPage jg-review')
      await new PlanPageHarness(ember()).decisions.should.eql(['DEC-2 Port the tests first'])
      await a11yAuditChecked()
    })

    test('a plan that is not in the links of the repo says so (FR-19)', async function () {
      await startKiln(this.owner)
      await visit('/plan/joegaudet/ember-lattice/prd/2026-01-01-gone')
      const page = new PlanPageHarness(ember())

      await page.title.should.equal('prd/2026-01-01-gone')
      await page.message.should.equal(
        'The knowledge base of joegaudet/ember-lattice has no plan prd/2026-01-01-gone.',
      )
      await a11yAuditChecked()
    })
  })
})
