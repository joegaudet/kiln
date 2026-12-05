import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { TitleBarHarness } from '@ember-joinery/test-support'
import { GhSignInHarness, ShellHarness, StackListHarness } from '@kiln/test-support'
import { callsOf, fakeClipboard, fakeHost, startDesktop, startKiln } from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'

module('Acceptance | the desktop app (FR-2, NFR-1)', function (hooks) {
  setupApplicationTest(hooks)

  test('the page reads GitHub only through the bridge of the preload script', async function (assert) {
    const { channels, host } = await startDesktop(this.owner)
    await visit('/?view=cards')

    await new StackListHarness(ember()).cards.label.should.equal('Stack #12')
    assert.deepEqual(channels, ['accounts:list', 'github:graphql', 'github:graphql'])
    assert.deepEqual(callsOf(host), ['KilnList joegaudet', 'KilnRestack joegaudet'])
    await a11yAuditChecked()
  })

  test('on macOS, the title bar keeps room for the traffic lights', async function (assert) {
    await startDesktop(this.owner, fakeHost(), 'darwin')
    await visit('/')

    const bar = new TitleBarHarness('kiln')
    assert.strictEqual(bar.controls, 'start')
    assert.true(bar.isDraggable)
    await new ShellHarness(ember()).brand.should.equal('Kiln')
    await a11yAuditChecked()
  })

  test('on Windows and Linux, the title bar is in the area beside the window controls', async function (assert) {
    await startDesktop(this.owner, fakeHost(), 'win32')
    await visit('/')

    assert.strictEqual(new TitleBarHarness('kiln').controls, 'overlay')
    await a11yAuditChecked()
  })

  test('the PWA has no title bar of its own', async function (assert) {
    await startKiln(this.owner)
    await visit('/')

    assert.false(new TitleBarHarness('kiln').exists)
    await new ShellHarness(ember()).brand.should.equal('Kiln')
  })

  test('with no gh account, the page shows gh auth login, Copy and Check again', async function (assert) {
    const host = fakeHost(undefined, [])
    await startDesktop(this.owner, host)
    const clipboard = fakeClipboard(this.owner)
    await visit('/')
    const screen = new GhSignInHarness(ember())

    await screen.title.should.equal('Sign in to GitHub with gh')
    await screen.command.should.equal('gh auth login')
    await screen.status.should.equal('')

    await screen.copy()
    await screen.status.should.equal('Kiln copied the command.')
    assert.deepEqual(clipboard, ['gh auth login'])

    await screen.checkAgain()
    await screen.status.should.equal('gh has no github.com account yet.')
    await a11yAuditChecked()

    host.addAccount({ login: 'joegaudet', source: 'gh' })
    await screen.checkAgain()

    assert.strictEqual(await screen.count(), 0)
    await new StackListHarness(ember()).shownView.should.equal('tree')
    assert.deepEqual(callsOf(host), ['KilnList joegaudet', 'KilnRestack joegaudet'])
  })
})
