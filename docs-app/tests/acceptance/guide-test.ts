import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { GridHarness } from '@ember-lattice/test-support'
import { GuideBarHarness, GuideNavHarness, GuidePageHarness } from '@kiln/test-support'
import { a11yAudit } from 'docs-app/tests/helpers/a11y-audit'

const SITE = 'https://ember-workbench.dev/kiln/'
const MOCKUPS = `${SITE}docs/one-pagers/2026-12-05-kiln-tracker/ui/`

/**
 * The pages of the contents, in order: the name, the heading, and the status. A page of a feature
 * that Kiln does not have yet says so at the top (CLAUDE.md: the guide describes only what Kiln
 * has). A page of a feature that Kiln has shows no status.
 */
const PAGES: [name: string, heading: string, status: string][] = [
  ['Overview', 'The Kiln guide', ''],
  ['Install the desktop app', 'Install the desktop app', ''],
  ['Use the PWA', 'Use the PWA', ''],
  ['Sign in', 'Sign in', ''],
  ['Try the demo', 'Try the demo', ''],
  ['The stack list', 'The stack list', ''],
  ['The pull request page', 'The pull request page', ''],
  ['Links to the plan', 'Links to the plan', ''],
  [
    'The tracker',
    'The tracker',
    'Planned. The engine is built and tested in @kiln/tracker. The screens and the server are not built.',
  ],
  [
    'Issues and keys',
    'Issues and keys',
    'Planned. The key rules and the key ledger are built and tested. The issue screens are not built.',
  ],
  [
    'Estimates and the story stick',
    'Estimates and the story stick',
    'Planned. The schedule and the simulation are built and tested. The story stick is not built.',
  ],
  [
    'Forecasts and the range check',
    'Forecasts and the range check',
    'Planned. The forecast and the range check are built and tested. The screens are not built.',
  ],
  [
    'Rollouts and the Live state',
    'Rollouts and the Live state',
    'Planned. Kiln does not read Benchdog yet.',
  ],
  [
    'Feature cycles and predictions',
    'Feature cycles and predictions',
    'Planned. The cycle and the prediction are built and tested. The screens are not built.',
  ],
  [
    'The database',
    'The database',
    'In progress. The database package is built and tested. The Kiln server is not built.',
  ],
  [
    'Kiln and Lumberyard',
    'Kiln and Lumberyard',
    'Planned. Today, a plan link opens the plan on claude.ai or on GitHub Pages.',
  ],
]

module('Acceptance | the guide', function (hooks) {
  setupApplicationTest(hooks)

  test('the contents list each page, in order, in four groups', async function () {
    await visit('/')
    const nav = new GuideNavHarness(ember())
    await nav.pages().should.eql(PAGES.map(([name]) => name))
    await nav.groups().should.eql(['Start', 'Review', 'Plan', 'Connect'])
  })

  for (const [name, heading, status] of PAGES) {
    test(`the page "${name}" opens from the contents, says its status, and passes the audit`, async function () {
      await visit('/')
      await new GuideNavHarness(ember()).open(name)
      const page = new GuidePageHarness(ember())
      await page.title().should.equal(heading)
      await page.status().should.equal(status)
      await a11yAudit()
    })
  }

  test('the bar links to each part of the Kiln site', async function () {
    await visit('/')
    await new GuideBarHarness(ember())
      .links()
      .should.eql([
        `Kiln → ${SITE}`,
        `Guide → ${SITE}guide/`,
        `Demo → ${SITE}demo/`,
        `Docs → ${SITE}docs/`,
        'GitHub → https://github.com/joegaudet/kiln',
        `Open Kiln → ${SITE}app/`,
      ])
  })

  test('the overview walks through review, the tracker and Lumberyard', async function () {
    await visit('/')
    const page = new GuidePageHarness(ember())
    await page
      .sections()
      .should.eql([
        'Review stacks of pull requests',
        'Plan the work: the tracker',
        'Kiln and Lumberyard',
        'The desktop app and the PWA',
        'Where to start',
      ])
    await page.linksOut().should.include(`Open Kiln → ${SITE}app/`)
    await page.linksOut().should.include(`Try the demo → ${SITE}demo/`)
    await page.linksOut().should.include('GitHub → https://github.com/joegaudet/kiln')
    await page.linksOut().should.include(`Knowledge base → ${SITE}docs/`)
  })

  test('the demo page links to the demo and to the four screens of the tracker plan', async function () {
    await visit('/demo')
    const page = new GuidePageHarness(ember())
    await page.linksOut().should.include(`Open the demo → ${SITE}demo/`)
    await page.linksOut().should.include(`The issue list → ${MOCKUPS}issues.html`)
    await page.linksOut().should.include(`The story stick → ${MOCKUPS}story-stick.html`)
    await page.linksOut().should.include(`Feature cycles → ${MOCKUPS}cycles.html`)
    await page.linksOut().should.include(`Operate → ${MOCKUPS}operate.html`)
  })

  test('the Lumberyard page tells what works today, and what the two plans add', async function () {
    await visit('/lumberyard')
    await new GuidePageHarness(ember())
      .sections()
      .should.eql([
        'What Lumberyard is',
        'Today: links from links.json',
        'Planned: a link to the comments',
        'Planned: the Linked panel',
        'From a plan to a release',
        'Three apps, three GitHub Apps',
      ])
  })

  test('the PWA page sends the reader to the app at /kiln/app/', async function () {
    await visit('/pwa')
    await new GuidePageHarness(ember())
      .linksOut()
      .should.include(`ember-workbench.dev/kiln/app/ → ${SITE}app/`)
  })

  /** The reference tables of the guide are Lattice grids: the route, the grid label, the rows. */
  const TABLES: [route: string, label: string, rows: number, column: string, cell: string][] = [
    [
      '/tracker',
      'The parts of the engine',
      7,
      'Part',
      'The schedule: bars by blockers and by lanes',
    ],
    ['/feature-cycles', 'The stages of a feature cycle', 5, 'Stage', 'Build'],
    ['/database', 'The database settings', 7, 'Variable', 'KILN_DATABASE_URL'],
  ]

  for (const [route, label, rows, column, cell] of TABLES) {
    test(`the page ${route} shows its table in a Lattice grid`, async function () {
      await visit(route)
      const grid = GridHarness.named(ember(), label)
      await grid.rowCount().should.equal(rows)
      await grid.cell(0, column).text().should.equal(cell)
    })
  }
})
