import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render } from '@ember/test-helpers'
import { on } from '@ember/modifier'
import { configure, getConfig } from '@harnessed-ts/core'
import { ember } from '@harnessed-ts/ember'
import {
  CoderInsightsHarness,
  DemoNoticeHarness,
  LadderStripHarness,
  PolishHarness,
  PolishReportHarness,
  PolishTabHarness,
  FilesHarness,
  PlanPageHarness,
  NavSheetHarness,
  PrFrameHarness,
  ShellHarness,
  StackListHarness,
  StackPageHarness,
  StickPlansHarness,
  StoryStickHarness,
  TreeHarness,
  WorkbenchFooterHarness,
} from '@kiln/test-support'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { value } from 'kiln/tests/helpers/value'

// The reads of the Kiln harnesses that the other tests cannot show alone (rebuild WI-4). Each test
// renders the markup that the harness reads, so a change of the markup breaks it here first. The
// markup has no Kiln styles, so it gives its own colours to the contrast check of axe.
module('Integration | the Kiln harnesses', function (hooks) {
  setupRenderingTest(hooks)

  test('TreeHarness reads the inner width of the Tree in CSS px', async function () {
    await render(
      <template>
        <div
          data-test-kiln-tree
          style='inline-size: 300px; padding-inline: 10px; color: #111; background: #fff'
        >Tree</div>
      </template>,
    )

    await new TreeHarness(ember()).width.should.equal(320)
    await a11yAuditChecked()
  })

  test('FilesHarness reads the kinds of the drawn rows, and the texts of the threads', async function () {
    await render(
      <template>
        <div data-test-kiln-files style='color: #111; background: #fff'>
          <div data-test-kiln-diff-row data-kind='file' data-path='src/a.ts'>src/a.ts</div>
          <div data-test-kiln-diff-row data-kind='thread' data-path='src/a.ts'>
            joegaudet: Export the type too.
          </div>
          <div data-test-kiln-diff-row data-kind='pair' data-path='src/a.ts'>1 - a 1 + b</div>
        </div>
      </template>,
    )
    const files = new FilesHarness(ember())

    await files.drawnKinds.should.eql(['file', 'thread', 'pair'])
    await files.threads.should.eql(['joegaudet: Export the type too.'])
    await a11yAuditChecked()
  })

  test('PrFrameHarness reads the notice of the frame', async function () {
    await render(
      <template>
        <div data-test-kiln-pr-frame style='color: #111; background: #fff'>
          <p data-test-kiln-pr-frame-notice>
            Kiln could not read 2 parts of this pull request.
          </p>
        </div>
      </template>,
    )

    await new PrFrameHarness(ember()).notice.should.equal(
      'Kiln could not read 2 parts of this pull request.',
    )
    await a11yAuditChecked()
  })

  test('PrFrameHarness reads an empty notice when the frame has none', async function () {
    await render(
      <template>
        <div data-test-kiln-pr-frame style='color: #111; background: #fff'>Frame</div>
      </template>,
    )

    await new PrFrameHarness(ember()).notice.should.equal('')
    await a11yAuditChecked()
  })

  test('DemoNoticeHarness reads the title, the text and the two links of the notice', async function () {
    await render(
      <template>
        <div data-test-kiln-demo style='color: #111; background: #fff'>
          <p data-test-kiln-demo-title>This is a demo</p>
          <p data-test-kiln-demo-description>It shows recorded data.</p>
          <a href='../app/'>Open Kiln</a>
          <a href='../'>About Kiln</a>
        </div>
      </template>,
    )
    const notice = new DemoNoticeHarness(ember())

    await notice.title.should.equal('This is a demo')
    await notice.description.should.equal('It shows recorded data.')
    await notice.appUrl.should.equal('../app/')
    await notice.siteUrl.should.equal('../')
    await a11yAuditChecked()
  })

  test('ShellHarness reads the links that show and the menu, and NavSheetHarness reads the sheet (FR-24)', async function () {
    let opened = 0
    const open = () => opened++
    await render(
      <template>
        <div data-test-kiln-shell style='color: #111; background: #fff'>
          <button
            type='button'
            aria-expanded='true'
            data-test-kiln-nav-menu
            {{on 'click' open}}
          >Open menu</button>
          <nav aria-label='Kiln'>
            <a href='#/' hidden data-test-kiln-nav-link>Stacks</a>
            <a href='#/plans' data-test-kiln-nav-link>Plans</a>
          </nav>
          <div data-test-kiln-nav-sheet>
            <nav aria-label='Kiln pages'>
              <a href='#/' aria-current='page' data-test-kiln-nav-sheet-link>Stacks</a>
              <a href='#/plans' data-test-kiln-nav-sheet-link>Plans</a>
            </nav>
          </div>
        </div>
      </template>,
    )
    const shell = new ShellHarness(ember())
    await shell.navShown.should.eql(['Plans'])
    await shell.menuShown.should.equal(true)
    await shell.menuOpen.should.equal(true)
    await shell.openMenu()
    await value(() => opened).should.equal(1)

    const sheet = new NavSheetHarness(ember())
    await sheet.links.should.eql(['Stacks', 'Plans'])
    await sheet.current.should.equal('Stacks')
    await a11yAuditChecked()
  })

  test('ShellHarness reads no current link when no link of the nav marks the page', async function () {
    await render(
      <template>
        <div data-test-kiln-shell style='color: #111; background: #fff'>
          <nav aria-label='Kiln'>
            <a href='#/' data-test-kiln-nav-link>Stacks</a>
            <a href='#/stick' data-test-kiln-nav-link>Story stick</a>
          </nav>
        </div>
      </template>,
    )
    const shell = new ShellHarness(ember())

    await shell.nav.should.eql(['Stacks', 'Story stick'])
    await shell.navCurrent.should.equal('')
    await a11yAuditChecked()
  })

  test('StickPlansHarness reads an empty text when the page has plans', async function () {
    await render(
      <template>
        <div data-test-kiln-stick-plans style='color: #111; background: #fff'>
          <a href='#/stick/a/b/c' data-test-kiln-stick-plan>
            Lattice plan joegaudet/ember-lattice · 2 work items
          </a>
        </div>
      </template>,
    )
    const plans = new StickPlansHarness(ember())

    await plans.plans.should.eql(['Lattice plan joegaudet/ember-lattice · 2 work items'])
    await plans.empty.should.equal('')
    await a11yAuditChecked()
  })

  test('StoryStickHarness reads only the checked radios as the choices', async function () {
    await render(
      <template>
        <div data-test-kiln-stick style='color: #111; background: #fff'>
          <div role='radiogroup' aria-label='Place the bars'>
            <button type='button' role='radio' aria-checked='false'>By blockers only</button>
            <button type='button' role='radio' aria-checked='true'>
              One bar at a time in each lane
            </button>
          </div>
          <div role='radiogroup' aria-label='Show'>
            <button type='button' role='radio' aria-checked='true'>What is left</button>
          </div>
        </div>
      </template>,
    )

    await new StoryStickHarness(ember()).choices.should.eql([
      'One bar at a time in each lane',
      'What is left',
    ])
    await a11yAuditChecked()
  })

  test('PolishHarness reads the word, the accessible name and the value of the polish signal (FR-14)', async function () {
    await render(
      <template>
        <span data-test-kiln-polish data-value='due' style='color: #111; background: #fff'><span
            data-test-kiln-polish-word
          >Polish 74, due</span><span>, 1 round</span></span>
      </template>,
    )

    const polish = new PolishHarness(ember())
    await polish.word.should.equal('Polish 74, due')
    await polish.name.should.equal('Polish 74, due, 1 round')
    await polish.value.should.equal('due')
    await a11yAuditChecked()
  })

  test('PolishTabHarness reads the rounds, the detail, the findings, the links and the hint (FR-16, FR-24)', async function () {
    await render(
      <template>
        <section data-test-kiln-polish-tab style='color: #111; background: #fff'>
          <p data-test-kiln-insight-hint>Coder insights: a group.
            <a href='https://github.com/o/r/pull/9' data-test-kiln-insight-hint-link>Group</a></p>
          <div role='tablist' aria-label='Rounds'>
            <button type='button' role='tab' aria-selected='true' data-test-kiln-round>
              <span data-test-kiln-round-name>Round 2</span>
              72 → 81</button>
            <button type='button' role='tab' aria-selected='false' data-test-kiln-round>
              <span data-test-kiln-round-name>Round 1</span>
              64 → 72</button>
          </div>
          <p data-test-kiln-polish-summary>2 rounds · posted by kiln[bot]</p>
          <p data-test-kiln-polish-start>Start: health 64, before round 1.</p>
          <span data-test-kiln-round-tally>1 · 0 · 1</span>
          <p data-test-kiln-round-report-note>The report is in docs/quality/a.</p>
          <h2 data-test-kiln-round-heading>Round 2 of 2</h2>
          <p>Health <strong data-test-kiln-round-health>72 → 81</strong></p>
          <p data-test-kiln-round-gates>Gates <b>2 ran</b> pnpm lint · pnpm test</p>
          <ul aria-label='Findings'>
            <li data-test-kiln-finding>Nit · code-quality · Fixed The name is short.
              <a href='/files?file=a.ts' data-test-kiln-finding-diff>Show in the diff</a></li>
          </ul>
          <div data-test-kiln-round-review><p>The round fixed 2 findings.</p></div>
          <a href='https://claude.ai/artifact/R2' data-test-kiln-round-report>Open the report</a>
        </section>
      </template>,
    )

    const tab = new PolishTabHarness(ember())
    await tab.rounds.should.eql(['Round 2', 'Round 1'])
    await tab.roundCards.should.eql(['Round 2 72 → 81', 'Round 1 64 → 72'])
    await tab.summary.should.equal('2 rounds · posted by kiln[bot]')
    await tab.start.should.equal('Start: health 64, before round 1.')
    await tab.tally.should.equal('1 · 0 · 1')
    await tab.reportNote.should.equal('The report is in docs/quality/a.')
    await tab.selectedRound.should.equal('Round 2')
    await tab.heading.should.equal('Round 2 of 2')
    await tab.health.should.equal('72 → 81')
    await tab.gates.should.equal('Gates 2 ran pnpm lint · pnpm test')
    await tab.findings.should.eql([
      'Nit · code-quality · Fixed The name is short. Show in the diff',
    ])
    await tab.diffLinks.should.eql(['/files?file=a.ts'])
    await tab.markerReview.should.equal('The round fixed 2 findings.')
    await tab.reportLink.should.equal('https://claude.ai/artifact/R2')
    await tab.hint.should.equal('Coder insights: a group. Group')
    await tab.hintLink.should.equal('https://github.com/o/r/pull/9')
    await tab.empty.should.equal('')
    await a11yAuditChecked()
  })

  test('PolishTabHarness reads an empty tab: no rounds, no hint and no links (FR-16)', async function () {
    await render(
      <template>
        <section data-test-kiln-polish-tab style='color: #111; background: #fff'>
          <p data-test-kiln-polish-empty>No rounds yet.</p>
        </section>
      </template>,
    )

    const tab = new PolishTabHarness(ember())
    await tab.rounds.should.eql([])
    await tab.selectedRound.should.equal('')
    await tab.heading.should.equal('')
    await tab.hint.should.equal('')
    await tab.hintLink.should.equal(null)
    await tab.reportLink.should.equal(null)
    await tab.summary.should.equal('')
    await tab.tally.should.equal('')
    await tab.gates.should.equal('')
    await tab.reportNote.should.equal('')
    await tab.empty.should.equal('No rounds yet.')
    await a11yAuditChecked()
  })

  test('PolishReportHarness reads the chrome, the round switch and the frame of the report (FR-16)', async function () {
    await render(
      <template>
        <article data-test-kiln-polish-report style='color: #111; background: #fff'>
          <nav aria-label='Breadcrumb'><ol>
              <li data-test-kiln-polish-report-crumb><a href='/s'>Stack #5</a></li>
              <li data-test-kiln-polish-report-crumb>Polish</li>
            </ol></nav>
          <h1 data-test-kiln-polish-report-title>The polish report of round 2</h1>
          <p data-test-kiln-polish-report-where>At docs/quality/a/index.html.</p>
          <div role='group' aria-label='Round'>
            <button type='button' aria-pressed='false' data-test-kiln-polish-report-round>Round 1</button>
            <button type='button' aria-pressed='true' data-test-kiln-polish-report-round>Round 2</button>
          </div>
          <a href='https://kb.example/a/' data-test-kiln-polish-report-kb>Open in the knowledge base</a>
          <p data-test-kiln-polish-report-note>Kiln does not trust the page.</p>
          <iframe
            title='The report'
            sandbox=''
            srcdoc='<p>Report</p>'
            data-test-kiln-polish-report-frame
          ></iframe>
        </article>
      </template>,
    )

    const report = new PolishReportHarness(ember())
    await report.crumbs.should.eql(['Stack #5', 'Polish'])
    await report.title.should.equal('The polish report of round 2')
    await report.where.should.equal('At docs/quality/a/index.html.')
    await report.rounds.should.eql(['Round 1', 'Round 2'])
    await report.selectedRound.should.equal('Round 2')
    await report.knowledgeBaseLink.should.equal('https://kb.example/a/')
    await report.note.should.equal('Kiln does not trust the page.')
    await report.message.should.equal('')
    await report.frameSandbox.should.equal('')
    await report.frameDocument.should.equal('<p>Report</p>')
    await a11yAuditChecked()
  })

  test('PolishReportHarness reads the message and no frame when Kiln cannot show the report (FR-16)', async function () {
    await render(
      <template>
        <article data-test-kiln-polish-report style='color: #111; background: #fff'>
          <p data-test-kiln-polish-report-message>#144 has no polish round 9.</p>
        </article>
      </template>,
    )

    const report = new PolishReportHarness(ember())
    await report.message.should.equal('#144 has no polish round 9.')
    await report.rounds.should.eql([])
    await report.selectedRound.should.equal('')
    await report.knowledgeBaseLink.should.equal(null)
    await report.frameSandbox.should.equal(null)
    await report.frameDocument.should.equal(null)
    await a11yAuditChecked()
  })

  test('StackPageHarness reads the crumbs, the chips, the tiles and notes, the plan panel and the columns (FR-17, FR-18)', async function () {
    await render(
      <template>
        <div data-test-kiln-stack-page style='color: #111; background: #fff'>
          <div data-test-kiln-stack-main style='block-size: 40px'>
            <ol aria-label='Crumbs'>
              <li data-test-kiln-stack-crumb>Stacks</li>
              <li data-test-kiln-stack-crumb>Stack #5</li>
            </ol>
            <p data-test-kiln-stack-overline>Stack #5 · 4 pull requests</p>
            <h1 data-test-kiln-stack-title>Playwright driver</h1>
            <span data-test-kiln-stack-chip>HAR-58</span>
            <p><span data-test-kiln-stack-tile-name>Plan</span>
              <b data-test-kiln-stack-tile-value>1 to 3 weeks</b>
              <span data-test-kiln-stack-tile-note>15 of 18 points are left.</span></p>
            <span data-test-kiln-pr-number>#141</span>
            <p data-test-kiln-pr-head><span>Ready to merge</span>
              <span>11 checks</span></p>
            <p data-test-kiln-rail-foot><code>main</code> at <code>3e9f0c2</code> · no restack</p>
          </div>
          <aside data-test-kiln-stack-plan aria-label='Plan'>
            <div role='img' aria-label='Work items: 1 ready' data-test-kiln-stack-progress></div>
            <p data-test-kiln-plan-item>WI-1 The runner #141 Ready</p>
            <p data-test-kiln-plan-req data-state='ready'>FR-1</p>
            <p data-test-kiln-plan-req data-state='none'>FR-8</p>
            <p data-test-kiln-plan-coverage>1 of 2 covered</p>
            <p data-test-kiln-plan-decision>DEC-2 The runner owns the browser. #141</p>
          </aside>
        </div>
      </template>,
    )

    const page = new StackPageHarness(ember())
    await page.crumbs.should.equal('Stacks › Stack #5')
    await page.title.should.equal('Playwright driver')
    await page.overline.should.equal('Stack #5 · 4 pull requests')
    await page.chips.should.eql(['HAR-58'])
    await page.tiles.should.eql(['Plan 1 to 3 weeks'])
    await page.notes.should.eql(['15 of 18 points are left.'])
    await page.prs.should.eql(['#141'])
    await page.heads.should.eql(['Ready to merge 11 checks'])
    await page.railFoot.should.equal('main at 3e9f0c2 · no restack')
    await page.hasPlanPanel.should.equal(true)
    await page.progress.should.equal('Work items: 1 ready')
    await page.workItems.should.eql(['WI-1 The runner #141 Ready'])
    await page.requirements.should.eql(['FR-1 ready', 'FR-8 none'])
    await page.coverage.should.equal('1 of 2 covered')
    await page.decisions.should.eql(['DEC-2 The runner owns the browser. #141'])
    await page.planMessage.should.equal('')
    await page.columns.should.equal(1)
    await a11yAuditChecked()
  })

  test('PlanPageHarness reads the title, each work item card with its lines and ladder, one card by ID, the requirements, the polish ladders, the decisions and the messages (FR-19)', async function () {
    await render(
      <template>
        <article data-test-kiln-plan-page style='color: #111; background: #fff'>
          <h1 data-test-kiln-plan-page-title>Notebook export jobs</h1>
          <ul>
            <li data-test-kiln-plan-page-item>
              <h2 data-test-kiln-plan-page-item-title>WI-1 The export job</h2>
              <a href='#/pr/a/b/401/conversation' data-test-kiln-pr-title><span
                  data-test-kiln-pr-number
                >#401</span>
                The export job</a>
              <p data-test-kiln-plan-page-pr-line>#401 Ready to merge</p>
              <button type='button' data-test-kiln-plan-page-ladder-line><span
                  data-test-kiln-plan-page-ladder-text
                >86 after 2 rounds</span></button>
              <div data-test-kiln-ladder-strip>Polish ladder</div>
            </li>
            <li data-test-kiln-plan-page-item>
              <h2 data-test-kiln-plan-page-item-title>WI-2 The job queue</h2>
              <p data-test-kiln-plan-page-no-pr>No pull request</p>
            </li>
          </ul>
          <p data-test-kiln-plan-page-prd-message>The PRD page is too large to read.</p>
          <table>
            <tbody>
              <tr data-test-kiln-plan-page-req>
                <th scope='row'>FR-1</th>
                <td>The job</td>
                <td>WI-1</td>
                <td>#401</td>
              </tr>
            </tbody>
          </table>
          <ul>
            <li data-test-kiln-plan-page-polish-row>
              <p data-test-kiln-plan-page-polish-name>WI-1 The export job</p>
              <p data-test-kiln-plan-page-polish-about>#401 · Up to date at 7d20b1e</p>
              <p data-test-kiln-plan-page-polish-health>71 → 86 +15 None open</p>
            </li>
          </ul>
          <p data-test-kiln-plan-page-decision><b>DEC-1</b> One queue</p>
        </article>
      </template>,
    )

    const page = new PlanPageHarness(ember())
    await page.title.should.equal('Notebook export jobs')
    await page.items.should.eql([
      { title: 'WI-1 The export job', prs: ['#401'], ladders: 1 },
      { title: 'WI-2 The job queue', prs: [], ladders: 0 },
    ])
    const item = await page.item('WI-2')
    await item.empty.should.equal('No pull request')
    const first = await page.item('WI-1')
    await first.empty.should.equal('')
    await first.lines.should.eql(['#401 Ready to merge'])
    await first.ladderLines.should.eql(['86 after 2 rounds'])
    await first.strips.should.equal(1)
    await first.openLadder()
    await page.polishLadders.should.eql([
      {
        name: 'WI-1 The export job',
        about: '#401 · Up to date at 7d20b1e',
        health: '71 → 86 +15 None open',
      },
    ])
    await page.message.should.equal('')
    await page.requirements.should.eql(['FR-1 The job WI-1 #401'])
    await page.decisions.should.eql(['DEC-1 One queue'])
    await page.prdMessage.should.equal('The PRD page is too large to read.')
    await a11yAuditChecked()
  })

  test('PlanPageHarness reads the meta line, the sections, the points, the forecast, the runs, the chances and the driver (FR-19)', async function () {
    await render(
      <template>
        <article data-test-kiln-plan-page style='color: #111; background: #fff'>
          <p data-test-kiln-plan-page-meta>9 FRs · 3 NFRs · epic HAR-58</p>
          <nav aria-label='On this page'>
            <a href='#forecast' data-test-kiln-plan-page-section-link>Forecast</a>
            <a href='#work' data-test-kiln-plan-page-section-link>Work items</a>
          </nav>
          <h2 data-test-kiln-plan-forecast-title>What is left lands in 1 to 3 weeks.</h2>
          <p data-test-kiln-plan-forecast-note>2,000 seeded runs.</p>
          <p data-test-kiln-plan-forecast-note>22 of 28 inside.</p>
          <span data-test-kiln-plan-runs-mark>P10 13</span>
          <span data-test-kiln-plan-runs-bin></span>
          <span data-test-kiln-plan-runs-bin></span>
          <p data-test-kiln-plan-chance>Within 1 week 9%</p>
          <p data-test-kiln-plan-driver>WI-3 sets the span.</p>
          <p data-test-kiln-plan-page-item-points>3 to 13 points, median 5</p>
        </article>
      </template>,
    )

    const page = new PlanPageHarness(ember())
    await page.meta.should.equal('9 FRs · 3 NFRs · epic HAR-58')
    await page.sections.should.eql(['Forecast', 'Work items'])
    await page.forecast.should.equal('What is left lands in 1 to 3 weeks.')
    await page.forecastNotes.should.eql(['2,000 seeded runs.', '22 of 28 inside.'])
    await page.runMarks.should.eql(['P10 13'])
    await page.runBins.should.equal(2)
    await page.chances.should.eql(['Within 1 week 9%'])
    await page.driver.should.equal('WI-3 sets the span.')
    await page.points.should.eql(['3 to 13 points, median 5'])
    await a11yAuditChecked()
  })

  test('PlanPageHarness reads an empty forecast and an empty driver when the page has none (FR-19)', async function () {
    await render(
      <template>
        <article data-test-kiln-plan-page style='color: #111; background: #fff'>
          <h1 data-test-kiln-plan-page-title>Lattice plan</h1>
        </article>
      </template>,
    )

    const page = new PlanPageHarness(ember())
    await page.forecast.should.equal('')
    await page.driver.should.equal('')
    await page.chances.should.eql([])
    await a11yAuditChecked()
  })

  test('StoryStickHarness reads the estimates and the issue link of the selected bar, and clears it', async function () {
    let cleared = 0
    const clear = () => cleared++
    await render(
      <template>
        <div data-test-kiln-stick style='color: #111; background: #fff'>
          <span data-test-kiln-stick-estimate>Minimum 3</span>
          <span data-test-kiln-stick-estimate>Median 5</span>
          <a href='https://linear.app/workbench/issue/HAR-62' data-test-kiln-stick-issue>Open HAR-62</a>
          <button type='button' {{on 'click' clear}}>Clear the selection</button>
        </div>
      </template>,
    )

    const stick = new StoryStickHarness(ember())
    await stick.estimates.should.eql(['Minimum 3', 'Median 5'])
    await stick.issueLink.should.equal('Open HAR-62')
    await stick.clearSelection()
    await value(() => cleared).should.equal(1)
    await a11yAuditChecked()
  })

  test('StoryStickHarness reads an empty issue link when the panel has none', async function () {
    await render(
      <template>
        <div data-test-kiln-stick style='color: #111; background: #fff'>
          <p>Select a bar</p>
        </div>
      </template>,
    )

    await new StoryStickHarness(ember()).issueLink.should.equal('')
    await a11yAuditChecked()
  })

  test('LadderStripHarness reads the rounds, the status, the bars, the health, the open count and the action (FR-14, FR-15)', async function () {
    await render(
      <template>
        <div data-test-kiln-ladder-strip style='color: #111; background: #fff'>
          <span data-test-kiln-ladder-rounds>1 round</span>
          <span data-test-kiln-ladder-status>Stale: 2 commits after round 1</span>
          <ol aria-label='Rounds of #142'>
            <li data-test-kiln-rung><b>8.4</b> <span>Round 1</span> <span>1 open</span></li>
            <li data-test-kiln-rung data-test-kiln-ladder-due><b>?</b>
              <span>Round 2</span>
              <span>Due</span></li>
          </ol>
          <span data-test-kiln-ladder-health>Health <b>7.9 → 8.4</b> +0.5</span>
          <span data-test-kiln-ladder-open>1 open</span>
          <button type='button' data-test-kiln-ladder-action>Run round 2</button>
        </div>
      </template>,
    )

    const strip = new LadderStripHarness(ember())
    await strip.summary.should.eql({
      rounds: '1 round',
      status: 'Stale: 2 commits after round 1',
      bars: ['8.4 Round 1 1 open', '? Round 2 Due'],
      health: 'Health 7.9 → 8.4 +0.5',
      open: '1 open',
      action: 'Run round 2',
    })
    await strip.due.should.equal(true)
    await a11yAuditChecked()
  })

  test('the card reads its header, its rail foot, its ladder strip, its no-rounds box, and the signals with flat white space (FR-14)', async function () {
    await render(
      <template>
        <div data-test-kiln-stack-list style='color: #111; background: #fff'>
          <div data-test-kiln-stack-card>
            <ul>
              <li data-test-kiln-pr>
                <span data-test-kiln-pr-number>#141</span>
                <span data-test-kiln-signal>Approved</span>
                <p data-test-kiln-pr-head><span>Ready to merge</span>
                  <span>11 checks</span></p>
                <span data-test-kiln-covers>covers FR-1</span>
                <div data-test-kiln-ladder-strip>
                  <span data-test-kiln-ladder-rounds>2 rounds</span>
                  <span data-test-kiln-ladder-status>Up to date at 7d20b1e</span>
                  <ol aria-label='Rounds of #141'>
                    <li data-test-kiln-rung>8.0 Round 1 1 open</li>
                    <li data-test-kiln-rung>8.6 Round 2 None open</li>
                  </ol>
                  <span data-test-kiln-ladder-health>Health 7.1 → 8.6 +1.5</span>
                  <span data-test-kiln-ladder-open>0 open</span>
                  <a href='#/pr' data-test-kiln-ladder-action>Open the ladder</a>
                </div>
              </li>
              <li data-test-kiln-pr>
                <span data-test-kiln-pr-number>#145</span>
                <span data-test-kiln-signal>Draft</span>
                <div data-test-kiln-ladder-empty>
                  <span data-test-kiln-ladder-empty-text>No rounds yet. Run polish-once on
                    <code>feat/playwright-fixtures</code>
                    to start the ladder.</span>
                  <button type='button' data-test-kiln-ladder-copy>Copy the command</button>
                </div>
              </li>
            </ul>
            <p data-test-kiln-rail-foot><code>main</code> at <code>3e9f0c2</code></p>
          </div>
        </div>
      </template>,
    )

    const cards = new StackListHarness(ember()).cards
    await cards.head(141).should.equal('Ready to merge 11 checks')
    await cards.head(145).should.equal('')
    await cards.railFoot.should.equal('main at 3e9f0c2')
    await cards.ladder(141).should.eql({
      rounds: '2 rounds',
      status: 'Up to date at 7d20b1e',
      bars: ['8.0 Round 1 1 open', '8.6 Round 2 None open'],
      health: 'Health 7.1 → 8.6 +1.5',
      open: '0 open',
      action: 'Open the ladder',
    })
    await cards.ladder(145).should.equal(null)
    await cards
      .noRounds(145)
      .should.equal(
        'No rounds yet. Run polish-once on feat/playwright-fixtures to start the ladder.',
      )
    await cards.noRounds(141).should.equal(null)
    await cards.signals(141).should.eql(['Approved'])
    await cards.covers(141).should.equal('covers FR-1')
    await cards.covers(145).should.equal('')
    await a11yAuditChecked()
  })

  test('PrFrameHarness reads the signals of the header and the polish of the rail apart (FR-14)', async function () {
    await render(
      <template>
        <div data-test-kiln-pr-frame style='color: #111; background: #fff'>
          <span data-test-kiln-pr-frame-signals>
            <span data-test-kiln-signal>Ready</span>
            <span data-test-kiln-signal data-test-kiln-polish data-value='ok'><span
                data-test-kiln-polish-word
              >Polish 81</span>, 2 rounds</span>
          </span>
          <ol>
            <li data-test-kiln-rail-item>
              <a href='#226' data-test-kiln-rail-pr>2/4 #226 Port</a>
              <span data-test-kiln-rail-ladder><span aria-hidden='true'><span
                    data-test-kiln-rail-bar
                  ></span><span data-test-kiln-rail-bar></span></span>
                81 · 2 rounds</span>
            </li>
          </ol>
        </div>
      </template>,
    )

    const frame = new PrFrameHarness(ember())
    await frame.signals.should.eql(['Ready', 'Polish 81, 2 rounds'])
    await frame.polish.word.should.equal('Polish 81')
    await frame.railLadder(226).should.eql(['81 · 2 rounds', 2])
    await a11yAuditChecked()
  })

  test('PrFrameHarness reads the stack link and the acceptance criteria of the plan panel (board PullRequest)', async function () {
    await render(
      <template>
        <section data-test-kiln-pr-frame style='color: #111; background: #fff'>
          <a href='#/stack/o/r/5' data-test-kiln-pr-frame-stack>Stack #5 · Playwright driver</a>
          <aside data-test-kiln-plan-panel>
            <ul aria-label='Acceptance criteria'>
              <li data-test-kiln-plan-criterion><b>FR-3</b> Given a suite When it runs</li>
              <li data-test-kiln-plan-criterion><b>FR-4</b> Given a failed test</li>
            </ul>
          </aside>
        </section>
      </template>,
    )

    const frame = new PrFrameHarness(ember())
    await frame.stackLink.should.equal('Stack #5 · Playwright driver')
    await frame.criteria.should.eql(['FR-3 Given a suite When it runs', 'FR-4 Given a failed test'])
    await a11yAuditChecked()
  })

  test('PrFrameHarness reads no stack link and no criteria when the frame has none', async function () {
    await render(
      <template>
        <section data-test-kiln-pr-frame style='color: #111; background: #fff'>
          <h1>#226</h1>
        </section>
      </template>,
    )

    const frame = new PrFrameHarness(ember())
    await frame.stackLink.should.equal('')
    await frame.criteria.should.eql([])
    await a11yAuditChecked()
  })

  test('RecordedHarness reads the value of the test again on each try of a should', async function () {
    let reads = 0

    await value(() => ++reads).should.equal(3)
  })

  test('RecordedHarness fails with the value that it read last', async function () {
    const { defaultTimeout } = getConfig()
    configure({ defaultTimeout: 100 })
    try {
      const failure = await value(() => 1)
        .should.equal(2)
        .then(
          () => null,
          (error: unknown) => error as { actual?: unknown; expected?: unknown },
        )

      await value(() => failure?.actual).should.equal(1)
      await value(() => failure?.expected).should.equal(2)
    } finally {
      configure({ defaultTimeout })
    }
  })
  test('ShellHarness reads the gem and the colours of the bar, the canvas and the primary button', async function () {
    await render(
      <template>
        <div data-test-kiln-shell style='background: rgb(246, 244, 241); color: #111'>
          <div data-test-kiln-bar style='background: rgb(11, 11, 20); color: #fff'>
            <img data-test-kiln-gem src='/icons/kiln-gem.svg' alt='' width='16' height='16' />
            <span data-test-kiln-brand>Kiln</span>
          </div>
          <button
            type='button'
            class='jn-button-variant-default'
            style='background: rgb(180, 83, 9); color: #fff'
          >Go</button>
        </div>
      </template>,
    )
    const shell = new ShellHarness(ember())

    await shell.gem.should.equal('/icons/kiln-gem.svg')
    await value(() => shell.colors()).should.eql({
      bar: 'rgb(11, 11, 20)',
      canvas: 'rgb(246, 244, 241)',
      primary: 'rgb(180, 83, 9)',
    })
    await a11yAuditChecked()
  })

  test('WorkbenchFooterHarness reads the entry and the links of the footer', async function () {
    await render(
      <template>
        <footer style='background: #fff; color: #111'>
          <a href='https://joegaudet.com/kiln/' style='color: #111'>Kiln</a>
          <a href='https://joegaudet.com/kiln/guide/' style='color: #111'>Guide</a>
        </footer>
      </template>,
    )
    // Not named `footer`: a template reads a JS name in scope before the HTML tag of that name.
    const workbench = new WorkbenchFooterHarness(ember())

    await workbench.entry.should.equal('Kiln')
    await workbench.links.should.eql(['Kiln', 'Guide'])
    await a11yAuditChecked()
  })

  test('CoderInsightsHarness reads the head, the tabs, the tiles, the run bar, each group and the steps (FR-23)', async function () {
    await render(
      <template>
        <article data-test-kiln-coder-insights style='color: #111; background: #fff'>
          <p data-test-kiln-coder-insights-overline>a/b · TEAM AB</p>
          <h1 data-test-kiln-coder-insights-title>Insights</h1>
          <a href='#x' data-test-kiln-insights-tab>Coder insights 2</a>
          <ul>
            <li>
              <span data-test-kiln-insights-tile-name>Groups that pass</span>
              <span data-test-kiln-insights-tile-value>1</span>
              <span data-test-kiln-insights-tile-note>The dismissed group does not count.</span>
            </li>
          </ul>
          <button type='button' data-test-kiln-insights-run>Run Coder insights</button>
          <code data-test-kiln-insights-run-arg>days=60</code>
          <p data-test-kiln-coder-insights-run-note>Run Coder insights in the Kiln desktop app</p>
          <strong data-test-kiln-insights-step>Find the group.</strong>
          <ul>
            <li data-test-kiln-insight-row>
              <h2><span data-test-kiln-insight-title>A console.log stays in src</span></h2>
              <span data-test-kiln-insight-kind>Check</span>
              <span data-test-kiln-insight-state>Open</span>
              <code data-test-kiln-insight-branch>insights/console-log-in-src</code>
              <p data-test-kiln-insight-why>Why a check: ESLint finds it.</p>
              <span data-test-kiln-insight-evidence>#212 round 2</span>
              <p data-test-kiln-insight-facts>1 pull request</p>
              <a href='https://github.com/a/b/pull/241' data-test-kiln-insight-pr>#241 Coder
                insights: no console.log</a>
              <span data-test-kiln-insight-pr-chip>Draft</span>
              <p data-test-kiln-insight-pr-note>Open · checks pass · live from GitHub</p>
              <span data-test-kiln-insight-before>4 of 10</span>
              <span data-test-kiln-insight-after>None yet</span>
              <p data-test-kiln-insight-change>Not measured</p>
              <p data-test-kiln-insight-recurrence-note>Counts start when #241 merges.</p>
              <button type='button' data-test-kiln-insight-toggle>Hide the findings</button>
              <span data-test-kiln-insight-finding-round>#212 round 2</span>
              <span data-test-kiln-insight-finding-text>A console.log stays.</span>
              <code data-test-kiln-insight-finding-path>src/a.ts:1</code>
              <span data-test-kiln-insight-finding-state>Fixed</span>
              <p data-test-kiln-insight-replay>Replay: 1 of 1 evidence lines flagged.</p>
            </li>
            <li data-test-kiln-insight-row>
              <h2><span data-test-kiln-insight-title>A TODO stays</span></h2>
              <span data-test-kiln-insight-state>Dismissed</span>
              <p data-test-kiln-insight-dismissed>Dismissed on 2026-11-20.</p>
            </li>
          </ul>
        </article>
      </template>,
    )
    const screen = new CoderInsightsHarness(ember())

    await screen.overline.should.equal('a/b · TEAM AB')
    await screen.title.should.equal('Insights')
    await screen.tabs.should.eql(['Coder insights 2'])
    await screen.tiles.should.eql([
      { name: 'Groups that pass', value: '1', note: 'The dismissed group does not count.' },
    ])
    await screen.runButtons.should.equal(1)
    await screen.runArgs.should.eql(['days=60'])
    await screen.runNote.should.equal('Run Coder insights in the Kiln desktop app')
    await screen.steps.should.eql(['Find the group.'])
    await screen.message.should.equal('')
    await screen.stateOf('A TODO stays').should.equal('Dismissed')
    await screen.rows.should.eql([
      {
        title: 'A console.log stays in src',
        kind: 'Check',
        state: 'Open',
        branch: 'insights/console-log-in-src',
        why: 'Why a check: ESLint finds it.',
        evidence: ['#212 round 2'],
        facts: '1 pull request',
        pr: '#241 Coder insights: no console.log',
        prChip: 'Draft',
        prNote: 'Open · checks pass · live from GitHub',
        recurrence: {
          before: '4 of 10',
          after: 'None yet',
          change: 'Not measured',
          note: 'Counts start when #241 merges.',
        },
      },
      {
        title: 'A TODO stays',
        kind: '',
        state: 'Dismissed',
        branch: '',
        why: '',
        evidence: [],
        facts: '',
        pr: '',
        prChip: '',
        prNote: '',
        recurrence: { before: '', after: '', change: '', note: '' },
      },
    ])
    const check = await screen.group('A console.log stays in src')
    await check.toggleText.should.equal('Hide the findings')
    await check.findings.should.eql([
      { round: '#212 round 2', text: 'A console.log stays.', path: 'src/a.ts:1', state: 'Fixed' },
    ])
    await check.replay.should.equal('Replay: 1 of 1 evidence lines flagged.')
    const other = await screen.group('A TODO stays')
    await other.dismissed.should.equal('Dismissed on 2026-11-20.')
    await other.replay.should.equal('')
    await a11yAuditChecked()
  })

  test('CoderInsightsHarness reads the message of a repo with no group (FR-23)', async function () {
    await render(
      <template>
        <article data-test-kiln-coder-insights style='color: #111; background: #fff'>
          <p data-test-kiln-coder-insights-message>a/b has no Coder insights yet.</p>
        </article>
      </template>,
    )
    const screen = new CoderInsightsHarness(ember())

    await screen.message.should.equal('a/b has no Coder insights yet.')
    await screen.runNote.should.equal('')
    await screen.rows.should.eql([])
    await a11yAuditChecked()
  })

  test('StackListHarness reads the Coder insights badges and links, and opens the screen (FR-23, FR-25)', async function () {
    let opened = 0
    const open = (event: Event) => {
      event.preventDefault()
      opened += 1
    }
    await render(
      <template>
        <div data-test-kiln-stack-list style='color: #111; background: #fff'>
          <a href='#/repo/a/b/insights' data-test-kiln-insights-link {{on 'click' open}}><span
              data-test-kiln-insights-link-label
            >Coder insights</span>
            <span data-test-kiln-insight-badge>1 insight</span></a>
          <a href='#/repo/a/c/insights' tabindex='-1' data-test-kiln-insights-link><span
              data-test-kiln-insights-link-label
            >Coder insights</span></a>
        </div>
      </template>,
    )
    const list = new StackListHarness(ember())

    await list.insightBadges.should.eql(['1 insight'])
    await list.insightLinks.should.eql(['Coder insights', 'Coder insights'])
    await list.insightLinksInTabOrder.should.eql([true, false])
    await list.openInsights()
    await value(() => opened).should.equal(1)
    await a11yAuditChecked()
  })
})
