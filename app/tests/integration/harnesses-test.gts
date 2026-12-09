import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render } from '@ember/test-helpers'
import { configure, getConfig } from '@harnessed-ts/core'
import { ember } from '@harnessed-ts/ember'
import {
  DemoNoticeHarness,
  FilesHarness,
  PrFrameHarness,
  PrItemHarness,
  RailwaySettingsHarness,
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

  test('PrItemHarness reads the Railway state and links, and an empty state when there is none', async function () {
    await render(
      <template>
        <ul style='color: #111; background: #fff'>
          <li data-test-kiln-pr>
            <span data-test-kiln-railway-state>Railway: Live</span>
            <a href='https://a.up.railway.app' data-test-kiln-railway-link>Open</a>
            <span data-test-kiln-railway-link>Logs</span>
          </li>
          <li data-test-kiln-pr>No environment</li>
        </ul>
      </template>,
    )
    const [live, none] = await new PrItemHarness(ember()).all()

    await live!.railway.should.equal('Railway: Live')
    await live!.railwayLinks.should.eql([
      ['Open', 'https://a.up.railway.app'],
      ['Logs', null],
    ])
    await none!.railway.should.equal('')
    await a11yAuditChecked()
  })

  test('RailwaySettingsHarness reads the project ID and the status', async function () {
    await render(
      <template>
        <div data-test-kiln-railway-settings style='color: #111; background: #fff'>
          <label for='p'>Project ID</label>
          <input id='p' value='kiln-demo' data-test-kiln-railway-project />
          <p role='status'>Railway is on.</p>
        </div>
      </template>,
    )
    const settings = new RailwaySettingsHarness(ember())

    await settings.projectId.should.equal('kiln-demo')
    await settings.status.should.equal('Railway is on.')
    await a11yAuditChecked()
  })
})
