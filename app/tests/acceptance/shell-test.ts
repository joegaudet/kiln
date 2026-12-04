import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { ShellHarness } from '@kiln/test-support'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'

module('Acceptance | the shell', function (hooks) {
  setupApplicationTest(hooks)

  test('shows the brand and the title of the list, with no axe violation', async function () {
    await visit('/')
    const shell = new ShellHarness(ember())
    await shell.brand.should.equal('Kiln')
    await shell.title.should.equal('Your stacks')
    await a11yAuditChecked()
  })
})
