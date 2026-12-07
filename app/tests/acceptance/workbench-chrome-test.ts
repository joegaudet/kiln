import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { ShellHarness, WorkbenchFooterHarness } from '@kiln/test-support'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { fakeHost, startDesktop, startKiln } from 'kiln/tests/helpers/kiln'
import { startWeb, webPage } from 'kiln/tests/helpers/web'
import { value } from 'kiln/tests/helpers/value'

module('Acceptance | the Workbench bar and footer of Kiln', function (hooks) {
  setupApplicationTest(hooks)

  test('the PWA shows the dark bar with the Kiln gem, the warm canvas and the amber primary (FR-20)', async function () {
    await startWeb(this.owner, webPage())
    await visit('/')

    const shell = new ShellHarness(ember())
    await shell.brand.should.equal('Kiln')
    await shell.gem.should.match(/icons\/kiln-gem\.svg$/)
    await value(() => shell.colors()).should.eql({
      bar: 'rgb(11, 11, 20)',
      canvas: 'rgb(246, 244, 241)',
      primary: 'rgb(180, 83, 9)',
    })
    await a11yAuditChecked()
  })

  test('the desktop title bar is the same dark bar with the Kiln gem (FR-20)', async function () {
    await startDesktop(this.owner, fakeHost(), 'win32')
    await visit('/')

    const shell = new ShellHarness(ember())
    await shell.brand.should.equal('Kiln')
    await shell.gem.should.match(/icons\/kiln-gem\.svg$/)
    await value(async () => (await shell.colors()).bar).should.equal('rgb(11, 11, 20)')
    await a11yAuditChecked()
  })

  test('the end of the page shows the Workbench footer with the Kiln entry (FR-21)', async function () {
    await startKiln(this.owner)
    await visit('/')

    const footer = new WorkbenchFooterHarness(ember())
    await footer.entry.should.equal('Kiln')
    await footer.links.should.include('Guide')
    await footer.links.should.include('More from Ember Workbench')
    await a11yAuditChecked()
  })
})
