import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { GuideNavHarness, GuidePageHarness } from '@kiln/test-support'
import { a11yAudit } from 'docs-app/tests/helpers/a11y-audit'

/** The pages of the contents, in order, with the heading of each one. */
const PAGES: [name: string, heading: string][] = [
  ['Overview', 'Review stacks of pull requests'],
  ['Install the desktop app', 'Install the desktop app'],
  ['Use the PWA', 'Use the PWA'],
  ['Sign in', 'Sign in'],
  ['The stack list', 'The stack list'],
  ['The pull request page', 'The pull request page'],
]

module('Acceptance | the guide', function (hooks) {
  setupApplicationTest(hooks)

  test('the contents list each page, in order', async function () {
    await visit('/')
    await new GuideNavHarness(ember()).pages().should.eql(PAGES.map(([name]) => name))
  })

  for (const [name, heading] of PAGES) {
    test(`the page "${name}" opens from the contents, and passes the audit`, async function () {
      await visit('/')
      await new GuideNavHarness(ember()).open(name)
      await new GuidePageHarness(ember()).title().should.equal(heading)
      await a11yAudit()
    })
  }

  test('the overview links to the PWA, the repo and the knowledge base', async function () {
    await visit('/')
    const page = new GuidePageHarness(ember())
    await page.linksOut().should.include('Open the PWA → https://joegaudet.com/kiln/')
    await page.linksOut().should.include('GitHub → https://github.com/joegaudet/kiln')
    await page.linksOut().should.include('Knowledge base → https://joegaudet.com/kiln/docs/')
  })
})
