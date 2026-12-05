import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { settled, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { FW7_STORE } from '@kiln/web'
import { Fw7Harness } from '@kiln/test-support'
import type ClipboardService from 'kiln/services/clipboard'
import { atWidth, resetWidth, startKiln } from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { value } from 'kiln/tests/helpers/value'

const DAY = 86_400_000

/** Deletes the database and the cache of the probe. A delete waits for an open connection. */
async function clearProbe(): Promise<void> {
  await caches.delete(FW7_STORE)
  await new Promise(resolve => {
    const request = indexedDB.deleteDatabase(FW7_STORE)
    request.onsuccess = request.onerror = request.onblocked = resolve
  })
}

module('Acceptance | the probe of FW-7', function (hooks) {
  setupApplicationTest(hooks)
  hooks.beforeEach(clearProbe)
  hooks.afterEach(async () => {
    resetWidth()
    await clearProbe()
  })

  test('shows the viewport of the window, and the layout that Kiln uses', async function () {
    await startKiln(this.owner)
    await atWidth(626)
    await visit('/fw7')
    const probe = new Fw7Harness(ember())

    await probe.reading('CSS viewport').should.equal(`${innerWidth} x ${innerHeight} CSS px`)
    await probe.reading('Device pixel ratio').should.equal(String(devicePixelRatio))
    await probe
      .reading('Screen')
      .should.equal(`${window.screen.width} x ${window.screen.height} CSS px`)
    await probe.reading('Kiln layout').should.equal('panes, at 626 CSS px')
    await probe.reading('Home screen app').should.equal('No')
    // Chrome has the Device Posture API, and a laptop is "continuous".
    const posture = (navigator as { devicePosture?: { type: string } }).devicePosture
    await probe.reading('Posture').should.equal(posture?.type ?? 'Not in this browser')
    await a11yAuditChecked()
  })

  test('lists each resize of the window, the newest first', async function () {
    const { clock } = await startKiln(this.owner)
    await visit('/fw7')
    const probe = new Fw7Harness(ember())
    await probe.events.should.eql([])

    clock.tick(1500)
    window.dispatchEvent(new Event('resize'))
    await settled()

    await probe.events.should.eql([
      `1.5 s: resize, ${innerWidth} x ${innerHeight} CSS px, ratio ${devicePixelRatio}`,
    ])
  })

  test('writes the markers, and a later visit reads their age', async function () {
    const { clock } = await startKiln(this.owner)
    await visit('/fw7')
    const probe = new Fw7Harness(ember())
    await probe.marker('IndexedDB').should.equal('No marker')
    await probe.marker('Cache').should.equal('No marker')

    await probe.writeMarkers()

    await probe.marker('IndexedDB').should.equal('Written 2026-12-04 14:02 UTC, 0 days ago')
    await probe.marker('Cache').should.equal('Written 2026-12-04 14:02 UTC, 0 days ago')
    await a11yAuditChecked()

    clock.tick(8 * DAY)
    await visit('/')
    await visit('/fw7')

    await probe.marker('IndexedDB').should.equal('Written 2026-12-04 14:02 UTC, 8 days ago')
    await probe.marker('Cache').should.equal('Written 2026-12-04 14:02 UTC, 8 days ago')
    await probe.visits.should.eql(['2026-12-12 14:02 UTC', '2026-12-04 14:02 UTC'])
  })

  test('copies the report for the plan', async function () {
    await startKiln(this.owner)
    const copied: string[] = []
    ;(this.owner.lookup('service:clipboard') as ClipboardService).use(async text => {
      copied.push(text)
    })
    await visit('/fw7')
    const probe = new Fw7Harness(ember())

    await probe.copyReport()

    await probe.copied.should.equal('Copied the report.')
    const report = () => JSON.parse(copied[0] ?? '{}') as Record<string, unknown>
    await value(() => Object.keys(report())).should.eql([
      'ran',
      'userAgent',
      'viewport',
      'layout',
      'events',
      'markers',
      'visits',
      'storage',
      'serviceWorker',
      'caches',
    ])
    await value(() => report()['ran']).should.equal('2026-12-04T14:02:00.000Z')
    await value(() => (report()['viewport'] as { width: number }).width).should.equal(innerWidth)
  })
})
