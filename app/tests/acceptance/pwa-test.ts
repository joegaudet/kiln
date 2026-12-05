import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { settled, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { DialogHarness, DropdownMenuHarness } from '@ember-joinery/test-support'
import {
  OfflineHarness,
  ShellHarness,
  StackListHarness,
  UpdatePromptHarness,
} from '@kiln/test-support'
import { SKIP_WAITING } from '@kiln/web/build'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { fakePwa, startPwa } from 'kiln/tests/helpers/pwa'
import { startWeb, webPage } from 'kiln/tests/helpers/web'

const GITHUB = 'https://api.github.com'

/** A page of the PWA that opens with a stored sign-in and no network. */
async function storedSignIn() {
  const page = webPage()
  await page.store.seal('ghr_0')
  page.network = false
  return page
}

module('Acceptance | the PWA installs, and its shell works offline (FR-4)', function (hooks) {
  setupApplicationTest(hooks)

  test('a new release shows "A new version of Kiln is ready", and Reload moves to it', async function (assert) {
    const pwa = fakePwa()
    await startPwa(this.owner, pwa)
    await startWeb(this.owner, webPage({ callback: true }))
    await visit('/')
    const prompt = new UpdatePromptHarness(ember())
    assert.strictEqual(await prompt.count(), 0, 'no prompt before a release')

    const next = pwa.container.registration.update()
    await settled()

    await prompt.text.should.equal('A new version of Kiln is ready.')
    await a11yAuditChecked()
    await prompt.reload()
    assert.deepEqual(next.messages, [SKIP_WAITING])
    assert.strictEqual(pwa.reloads, 0, 'the page waits until the new version takes over')
    pwa.container.takeOver()
    assert.strictEqual(pwa.reloads, 1)
  })

  test('opened with no network, the shell shows the message and no pull request data', async function (assert) {
    const page = await storedSignIn()
    await startPwa(this.owner, fakePwa({ online: false }))
    await startWeb(this.owner, page)

    await visit('/')

    await new ShellHarness(ember()).brand.should.equal('Kiln')
    const offline = new OfflineHarness(ember())
    await offline.title.should.equal('No network')
    await offline.description.should.equal('Kiln shows your stacks when the network comes back.')
    assert.strictEqual(await new StackListHarness(ember()).count(), 0)
    assert.deepEqual(
      page.calls.filter(url => url.startsWith(GITHUB)),
      [],
      'no data from GitHub',
    )
    await a11yAuditChecked()
  })

  test('when the network comes back, Kiln signs in again and shows the list', async function (assert) {
    const page = await storedSignIn()
    const pwa = fakePwa({ online: false })
    await startPwa(this.owner, pwa)
    await startWeb(this.owner, page)
    await visit('/?view=cards')

    page.network = true
    pwa.goOnline()
    await settled()

    const list = new StackListHarness(ember())
    await list.cards.label.should.equal('Stack #12')
    assert.strictEqual(await new OfflineHarness(ember()).count(), 0)
    await a11yAuditChecked()
  })

  test('a server that does not answer shows the same message, and Try again signs in', async function (assert) {
    const page = await storedSignIn()
    await startPwa(this.owner, fakePwa({ online: true }))
    await startWeb(this.owner, page)
    await visit('/?view=cards')
    const offline = new OfflineHarness(ember())
    await offline.title.should.equal('No network')

    page.network = true
    await offline.tryAgain()
    await settled()

    await new StackListHarness(ember()).cards.label.should.equal('Stack #12')
    assert.strictEqual(await offline.count(), 0)
  })

  test('on iOS, Install Kiln in the account menu shows the steps of Safari', async function (assert) {
    await startPwa(this.owner, fakePwa({ ios: true }))
    await startWeb(this.owner, webPage({ callback: true }))
    await visit('/')
    const menu = new DropdownMenuHarness('account')
    await menu.open()
    assert.deepEqual(menu.items, ['Install Kiln', 'Sign out'])

    await menu.select('Install Kiln')

    const dialog = new DialogHarness('install')
    assert.true(dialog.isOpen)
    assert.strictEqual(dialog.label, 'Install Kiln')
    assert.strictEqual(dialog.descriptionText, 'Tap Share, then Add to Home Screen.')
    assert.true(dialog.hasFocus, 'the focus moves into the dialog')
    await a11yAuditChecked(dialog.content!)
    await dialog.close()
    assert.false(dialog.isOpen)
  })

  test('the app on the home screen has no Install item', async function (assert) {
    await startPwa(this.owner, fakePwa({ ios: true, standalone: true }))
    await startWeb(this.owner, webPage({ callback: true }))
    await visit('/')
    const menu = new DropdownMenuHarness('account')

    await menu.open()

    assert.deepEqual(menu.items, ['Sign out'])
    await menu.close()
  })

  test('in Chromium, Install Kiln shows the prompt of the browser, one time', async function (assert) {
    const pwa = fakePwa()
    await startPwa(this.owner, pwa)
    await startWeb(this.owner, webPage({ callback: true }))
    await visit('/')
    const offer = pwa.offerInstall()
    await settled()
    assert.true(offer.defaultPrevented, 'the browser does not show its own bar')
    const menu = new DropdownMenuHarness('account')
    await menu.open()
    assert.deepEqual(menu.items, ['Install Kiln', 'Sign out'])

    await menu.select('Install Kiln')
    await settled()

    assert.strictEqual(offer.prompts, 1)
    await menu.open()
    assert.deepEqual(menu.items, ['Sign out'])
    await menu.close()
  })
})
