import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import type Owner from '@ember/owner'
import { ember } from '@harnessed-ts/ember'
import { DiffView } from '@kiln/pr'
import { TimelineHarness } from '@ember-lattice/test-support'
import {
  DemoNoticeHarness,
  ShellHarness,
  SignInHarness,
  StackListHarness,
  StickPlansHarness,
  StoryStickHarness,
} from '@kiln/test-support'
import type HostService from 'kiln/services/host'
import type PreferencesService from 'kiln/services/preferences'
import { siteDemo } from 'kiln/stories/seed'
import { atWidth, callsOf, resetWidth, startKiln } from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { value } from 'kiln/tests/helpers/value'

const hostOf = (owner: Owner) => owner.lookup('service:host') as HostService

// The demo of the site (`/kiln/demo/`): the page of the PWA on the recorded answers of the
// stories. demo/main.ts gives it as `window.kilnDemo`, and the host starts it in the place of the
// sign-in. It calls no network.
module('Acceptance | the demo of the site', function (hooks) {
  setupApplicationTest(hooks)
  hooks.afterEach(() => resetWidth())

  test('the demo shows the recorded stack with no sign-in, and links to the app and the site', async function () {
    const demo = siteDemo()
    await hostOf(this.owner).startDemo(demo)
    await visit('/?view=cards')

    await new StackListHarness(ember()).cards.label.should.equal('Stack #12')
    await new SignInHarness(ember()).should.be.absent()
    const notice = new DemoNoticeHarness(ember())
    await notice.title.should.equal('This is a demo of Kiln')
    await notice.description.should.equal(
      'It shows the recorded pull requests of one stack, and a plan with sample estimates. It does not call GitHub.',
    )
    await notice.appUrl.should.equal('../app/')
    await notice.siteUrl.should.equal('../')
    await value(() => callsOf(demo.host)).should.eql([
      'KilnList joegaudet',
      'KilnRestack joegaudet',
      'KilnLinks joegaudet',
      'KilnLadders joegaudet',
    ])
    await a11yAuditChecked()
  })

  test('the demo turns the story stick on, and draws the template plan of Lattice', async function () {
    const demo = siteDemo()
    await hostOf(this.owner).startDemo(demo)
    await visit('/')
    const shell = new ShellHarness(ember())
    await shell.nav.should.eql(['Stacks', 'Review requests', 'Plans', 'Insights', 'Story stick'])

    await shell.openNav('Story stick')
    await new StickPlansHarness(ember()).open('The template is the configuration')

    await new StoryStickHarness(ember()).stats.should.eql([
      'Span 30 to 53 points, median 38',
      'The medians alone 34 points',
      'Work 55 points · done 18 · left 37',
    ])
    await TimelineHarness.named(
      ember(),
      'The story stick of The template is the configuration',
    ).barCount.should.equal(11)
    await a11yAuditChecked()
    // The stick reads the links that the list read.
    await value(() => callsOf(demo.host)).should.eql([
      'KilnList joegaudet',
      'KilnRestack joegaudet',
      'KilnLinks joegaudet',
      'KilnLadders joegaudet',
    ])
  })

  // The site shows the demo in a frame of about 340 CSS px on a phone.
  for (const width of [340, 390, 1280]) {
    test(`at ${width} CSS px, the text of the notice does not go under its links`, async function () {
      await hostOf(this.owner).startDemo(siteDemo())
      await visit('/')
      await atWidth(width)

      await new DemoNoticeHarness(ember()).textUnderLinks.should.be.false()
    })
  }

  test('the demo is the PWA: it has the capabilities of the PWA build', async function () {
    await hostOf(this.owner).startDemo(siteDemo())
    await visit('/')

    await value(() => hostOf(this.owner).host?.capabilities().build).should.equal('pwa')
  })

  test('the demo keeps the choices of the user in memory, apart from the app on the same origin', async function () {
    window.localStorage.removeItem('kiln.diff-view')
    await hostOf(this.owner).startDemo(siteDemo())
    await visit('/')
    const preferences = this.owner.lookup('service:preferences') as PreferencesService

    preferences.setDiffView(DiffView.Split)

    await value(() => preferences.diffView).should.equal(DiffView.Split)
    await value(() => window.localStorage.getItem('kiln.diff-view')).should.equal(null)
  })

  test('the app shows no demo notice', async function () {
    await startKiln(this.owner)
    await visit('/')

    await new StackListHarness(ember()).should.not.be.absent()
    await new DemoNoticeHarness(ember()).should.be.absent()
  })
})
