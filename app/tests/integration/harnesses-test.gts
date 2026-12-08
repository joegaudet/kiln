import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render } from '@ember/test-helpers'
import { on } from '@ember/modifier'
import { configure, getConfig } from '@harnessed-ts/core'
import { ember } from '@harnessed-ts/ember'
import {
  DemoNoticeHarness,
  FilesHarness,
  IssuePanelHarness,
  IssuesHarness,
  IssueStickHarness,
  CyclesHarness,
  OperateHarness,
  EstimatesHarness,
  PlanningHarness,
  PrFrameHarness,
  ShellHarness,
  StickPlansHarness,
  PlanImportHarness,
  StoryStickHarness,
  TeamSettingsHarness,
  TreeHarness,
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

  test('PlanImportHarness reads an off button, the message, and no report', async function () {
    await render(
      <template>
        <div data-test-kiln-stick style='color: #111; background: #fff'>
          <div data-test-kiln-plan-import>
            <button type='button' disabled data-test-kiln-plan-import-button>
              Import into KLN
            </button>
            <p data-test-kiln-plan-import-message>This plan files its issues in the Kiln team LAT.</p>
          </div>
        </div>
      </template>,
    )

    const page = new PlanImportHarness(ember())
    await page.present.should.equal(true)
    await page.button.should.equal('Import into KLN')
    await page.canImport.should.equal(false)
    await page.message.should.equal('This plan files its issues in the Kiln team LAT.')
    await page.report.should.eql([])
    await a11yAuditChecked()
  })

  test('IssueStickHarness reads the empty texts: no stick, no critical line, no error', async function () {
    await render(
      <template>
        <section data-test-kiln-issue-stick style='color: #111; background: #fff'>
          <p data-test-kiln-issue-stick-eyebrow>Project · HAR</p>
          <h1 data-test-kiln-issue-stick-title>Nothing</h1>
          <div data-test-kiln-issue-stick-empty>
            <p>No issue to place</p>
            <p>HAR has no open issue in Nothing.</p>
          </div>
        </section>
      </template>,
    )

    const page = new IssueStickHarness(ember())
    await page.eyebrow.should.equal('Project · HAR')
    await page.title.should.equal('Nothing')
    await page.empty.should.equal('No issue to place HAR has no open issue in Nothing.')
    await page.critical.should.equal('')
    await page.error.should.equal('')
    await page.forecast.should.eql([])
    await page.chances.should.eql([])
    await a11yAuditChecked()
  })

  test('CyclesHarness reads the summary of each chart, and empty texts', async function () {
    await render(
      <template>
        <section data-test-kiln-cycles style='color: #111; background: #fff'>
          <div role='img' aria-label='Days to Live in 2,000 runs' data-test-kiln-cycles-runs></div>
          <div role='img' aria-label='The cycles of the last 12' data-test-kiln-cycles-chart></div>
          <p data-test-kiln-cycles-no-flag><code>runner.cache</code>
            has no flag.</p>
        </section>
      </template>,
    )
    const page = new CyclesHarness(ember())

    await page.runs.should.equal('Days to Live in 2,000 runs')
    await page.chart.should.equal('The cycles of the last 12')
    await page.noFlag.should.equal('runner.cache has no flag.')
    await page.empty.should.equal('')
    await page.headline.should.equal('')
    await a11yAuditChecked()
  })

  test('OperateHarness reads the state of each step, the links and an empty eyebrow', async function () {
    await render(
      <template>
        <section data-test-kiln-operate style='color: #111; background: #fff'>
          <ol aria-label='The rollout'>
            <li data-test-kiln-operate-step data-state='done'>5%</li>
            <li data-test-kiln-operate-step data-state='halted'>Halted at 25%</li>
          </ol>
          <a href='https://example.com/admin/waffle/flag/' data-test-kiln-operate-provider-link>Open
            in Django admin</a>
          <span data-test-kiln-operate-filed-count>1 open</span>
          <ul aria-label='Filed'>
            <li data-test-kiln-operate-filed><span>OPS-4</span>
              <span>Remove the flag</span></li>
          </ul>
        </section>
      </template>,
    )
    const page = new OperateHarness(ember())

    await page.steps.should.eql(['5% (done)', 'Halted at 25% (halted)'])
    await page.providerLinks.should.eql(['https://example.com/admin/waffle/flag/'])
    await page.eyebrow.should.equal('')
    await page.controls.should.eql([])
    await page.filedCount.should.equal('1 open')
    await page.filed.should.eql(['OPS-4 Remove the flag'])
    await a11yAuditChecked()
  })

  test('IssuesHarness reads the rows, the groups and the empty texts of the issues', async function () {
    await render(
      <template>
        <section data-test-kiln-issues style='color: #111; background: #fff'>
          <p data-test-kiln-issues-eyebrow>TEAM HAR · 1 ISSUE · 0 IN TRIAGE</p>
          <h2 data-test-kiln-issues-group>Todo <span>1 · median 2 points</span></h2>
          <div data-test-kiln-issue-row>
            <span>!</span>
            <span>Medium</span>
            <span>HAR-64</span>
            <span>The guide</span></div>
        </section>
      </template>,
    )

    const page = new IssuesHarness(ember())
    await page.eyebrow.should.equal('TEAM HAR · 1 ISSUE · 0 IN TRIAGE')
    await page.groups.should.eql(['Todo 1 · median 2 points'])
    await page.rows.should.eql(['! Medium HAR-64 The guide'])
    await page.offline.should.equal('')
    await page.error.should.equal('')
    await page.empty.should.equal('')
    await a11yAuditChecked()
  })

  test('IssuesHarness reads the note of a Linear-backed team, and an empty text with none (WI-24)', async function () {
    await render(
      <template>
        <section data-test-kiln-issues style='color: #111; background: #fff'>
          <div data-test-kiln-issues-linear>Linear backs this team <p>Edits go to Linear.</p></div>
        </section>
      </template>,
    )

    await new IssuesHarness(ember()).linear.should.equal(
      'Linear backs this team Edits go to Linear.',
    )
    await render(
      <template>
        <section data-test-kiln-issues style='color: #111; background: #fff'>No note</section>
      </template>,
    )
    await new IssuesHarness(ember()).linear.should.equal('')
    await a11yAuditChecked()
  })

  test('IssuesHarness reads the saved views and the bulk edit, and their empty texts (WI-20)', async function () {
    await render(
      <template>
        <section data-test-kiln-issues style='color: #111; background: #fff'>
          <div role='radiogroup' aria-label='View'>
            <button type='button' role='radio' aria-checked='true'>List</button>
            <button type='button' role='radio' aria-checked='false'>Sheet</button>
          </div>
          <div data-test-kiln-issues-view-tools>
            <label for='saved'>Saved view</label>
            <select id='saved'>
              <option value='' data-test-kiln-saved-view-option>All issues</option>
              <option value='v1' selected data-test-kiln-saved-view-option>Mine</option>
            </select>
          </div>
          <span data-test-kiln-issues-selected>2 issues selected</span>
        </section>
      </template>,
    )

    const page = new IssuesHarness(ember())
    await page.viewChoices.should.eql(['List', 'Sheet'])
    await page.hasViewTools.should.equal(true)
    await page.savedViews.should.eql(['All issues', 'Mine'])
    await page.savedView.should.equal('Mine')
    await page.selectedCount.should.equal('2 issues selected')
    await page.bulkReport.should.equal('')
    await a11yAuditChecked()
  })

  test('IssuesHarness finds the button of the palette, clicks it and presses Mod+K (WI-21)', async function () {
    const keys: string[] = []
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'k') keys.push(`${event.metaKey || event.ctrlKey}+k`)
    }
    const onClick = () => keys.push('click')
    await render(
      <template>
        {{! template-lint-disable no-invalid-interactive }}
        <section data-test-kiln-issues style='color: #111; background: #fff' {{on 'keydown' onKey}}>
          <button type='button' {{on 'click' onClick}}>Search or run a command ⌘K</button>
        </section>
      </template>,
    )

    const page = new IssuesHarness(ember())
    await page.hasPaletteButton.should.equal(true)
    await page.openPalette()
    await page.pressPaletteKey()
    await value(() => keys).should.eql(['click', 'true+k'])
    await a11yAuditChecked()
  })

  test('IssuesHarness says when the page has no button of the palette (WI-21)', async function () {
    await render(
      <template>
        <section data-test-kiln-issues></section>
      </template>,
    )

    await new IssuesHarness(ember()).hasPaletteButton.should.equal(false)
  })

  test('PlanningHarness reads the unread count, the empty error and opens an issue by key (WI-22)', async function () {
    const opened: string[] = []
    const open = (key: string) => () => opened.push(key)
    await render(
      <template>
        <section data-test-kiln-planning style='color: #111; background: #fff'>
          <div role='tablist'>
            <button type='button' role='tab' aria-selected='false'>Triage 1</button>
            <button type='button' role='tab' aria-selected='true'>Inbox 12</button>
          </div>
          <ul role='listbox' aria-label='Inbox'>
            <li role='option' aria-selected='false' {{on 'click' (open 'HAR-600')}}>HAR-600 Other</li>
            <li role='option' aria-selected='false' {{on 'click' (open 'HAR-60')}}>HAR-60 The runner</li>
          </ul>
        </section>
      </template>,
    )

    const page = new PlanningHarness(ember())
    await page.unread.should.equal(12)
    await page.error.should.equal('')
    await page.openIssue('HAR-60')
    await value(() => opened).should.eql(['HAR-60'])
    await a11yAuditChecked()
  })

  test('TeamSettingsHarness reads the error, and an empty note with no forms (WI-26)', async function () {
    await render(
      <template>
        <section data-test-kiln-team-settings style='color: #111; background: #fff'>
          <p data-test-kiln-settings-error>Kiln cannot read this value.</p>
        </section>
        <section data-test-kiln-issues style='color: #111; background: #fff'>Issues</section>
        <section data-test-kiln-issue-panel style='color: #111; background: #fff'>Panel</section>
      </template>,
    )

    const page = new TeamSettingsHarness(ember())
    await page.error.should.equal('Kiln cannot read this value.')
    await page.note.should.equal('')
    await page.hasForms.should.equal(false)
    await new IssuesHarness(ember()).hasSettingsLink.should.equal(false)
    await new IssuePanelHarness(ember()).hasCustomFields.should.equal(false)
    await a11yAuditChecked()
  })

  test('PlanningHarness gives 0 unread when the Inbox tab has no count (WI-22)', async function () {
    await render(
      <template>
        <section data-test-kiln-planning>
          <div role='tablist'><button
              type='button'
              role='tab'
              aria-selected='true'
            >Inbox</button></div>
        </section>
      </template>,
    )

    await new PlanningHarness(ember()).unread.should.equal(0)
  })

  test('IssuePanelHarness reads the Subscribe button, or empty with no button (WI-22)', async function () {
    await render(
      <template>
        <aside data-test-kiln-issue-panel><button type='button'>Subscribe</button></aside>
      </template>,
    )
    await new IssuePanelHarness(ember()).subscribeButton.should.equal('Subscribe')

    await render(
      <template>
        <aside data-test-kiln-issue-panel></aside>
      </template>,
    )
    await new IssuePanelHarness(ember()).subscribeButton.should.equal('')
  })

  test('IssuePanelHarness reads the estimate, the stages and the fields, and the empty texts', async function () {
    await render(
      <template>
        <section data-test-kiln-issue-panel style='color: #111; background: #fff'>
          <label for='min'>Minimum</label>
          <select id='min'><option value='' selected>–</option><option value='2'>2</option></select>
          <label for='med'>Median</label>
          <select id='med'><option value=''>–</option><option value='3' selected>3</option></select>
          <label for='max'>Maximum</label>
          <select id='max'><option value=''>–</option><option value='8' selected>8</option></select>
          <span data-test-kiln-issue-stage data-state='now'>In review
            <span>2 days so far</span></span>
          <dl>
            <dt data-test-kiln-issue-field-name>State</dt>
            <dd data-test-kiln-issue-field-value>In review</dd>
          </dl>
        </section>
      </template>,
    )

    const panel = new IssuePanelHarness(ember())
    await panel.estimate.should.equal('– / 3 / 8')
    await panel.stages.should.eql(['In review 2 days so far (now)'])
    await panel.fields.should.eql(['State: In review'])
    await panel.presence.should.equal('')
    await panel.waits.should.equal('')
    await panel.effect.should.equal('')
    await panel.error.should.equal('')
    await a11yAuditChecked()
  })

  test('IssuesHarness finds and opens the Insights link, or says it has none (WI-23)', async function () {
    const clicks: string[] = []
    const click = (event: Event) => {
      event.preventDefault()
      clicks.push('insights')
    }
    await render(
      <template>
        <section data-test-kiln-issues style='color: #111; background: #fff'>
          <a
            href='#/insights/estimates'
            data-test-kiln-issues-insights
            {{on 'click' click}}
          >Insights</a>
        </section>
      </template>,
    )
    const page = new IssuesHarness(ember())
    await page.hasInsightsLink.should.equal(true)
    await page.openInsights()
    await value(() => clicks).should.eql(['insights'])

    await render(
      <template>
        <section data-test-kiln-issues></section>
      </template>,
    )
    await new IssuesHarness(ember()).hasInsightsLink.should.equal(false)
  })

  test('PlanningHarness opens the insights of a project (WI-23)', async function () {
    const clicks: string[] = []
    const click = (event: Event) => {
      event.preventDefault()
      clicks.push('project')
    }
    await render(
      <template>
        <section data-test-kiln-planning style='color: #111; background: #fff'>
          <a
            href='#/insights/estimates'
            data-test-kiln-project-insights
            {{on 'click' click}}
          >Insights of Reporter</a>
        </section>
      </template>,
    )
    await new PlanningHarness(ember()).openInsights()
    await value(() => clicks).should.eql(['project'])
    await a11yAuditChecked()
  })

  test('IssuePanelHarness reads the hint, or an empty text with no hint (WI-23)', async function () {
    await render(
      <template>
        <aside data-test-kiln-issue-panel><p data-test-kiln-issue-hint>Set an estimate.</p></aside>
      </template>,
    )
    await new IssuePanelHarness(ember()).hint.should.equal('Set an estimate.')

    await render(
      <template>
        <aside data-test-kiln-issue-panel></aside>
      </template>,
    )
    await new IssuePanelHarness(ember()).hint.should.equal('')
  })

  test('EstimatesHarness reads the scope, the check, the lists and chooses a scope (WI-23)', async function () {
    const picked: string[] = []
    const pick = (event: Event) => picked.push((event.target as HTMLSelectElement).value)
    await render(
      <template>
        <section data-test-kiln-estimates style='color: #111; background: #fff'>
          <span data-test-kiln-estimates-scope>Team HAR · 28 Live issues</span>
          <label for='scope'>Scope</label>
          <select id='scope' {{on 'change' pick}}>
            <option value=''>The whole team</option>
            <option value='Reporter'>Reporter</option>
          </select>
          <p data-test-kiln-estimates-check>22 of 28</p>
          <ul>
            <li data-test-kiln-estimates-project>Reporter No issues</li>
            <li data-test-kiln-estimates-cycle>Cycle 5 No issues</li>
          </ul>
          <ol><li data-test-kiln-estimates-flow>Live 28</li></ol>
        </section>
      </template>,
    )

    const page = new EstimatesHarness(ember())
    await page.scope.should.equal('Team HAR · 28 Live issues')
    await page.check.should.equal('22 of 28')
    await page.projects.should.eql(['Reporter No issues'])
    await page.cycles.should.eql(['Cycle 5 No issues'])
    await page.flow.should.eql(['Live 28'])
    await page.chooseScope('Reporter')
    await value(() => picked).should.eql(['Reporter'])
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
})
