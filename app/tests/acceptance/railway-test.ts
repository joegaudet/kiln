import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { DialogHarness, DropdownMenuHarness } from '@ember-joinery/test-support'
import {
  FakeHost,
  fakeRailway,
  linksAnswer,
  listAnswer,
  PWA,
  railwayEnvironments,
  restackAnswer,
  stack12Nodes,
} from '@kiln/host'
import { RailwaySettingsHarness, StackListHarness } from '@kiln/test-support'
import { startKiln } from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { value } from 'kiln/tests/helpers/value'

const LOGS_224 = 'https://railway.com/project/kiln-demo/service/docs?environmentId=pr-224&id=d224'

/** The PWA, signed in with the app, with Stack #12 and the Railway port that a test gives. */
function pwaHost(railway?: FakeHost['railway']): FakeHost {
  const host = new FakeHost({
    capabilities: PWA,
    accounts: [{ login: 'joegaudet', source: 'app' }],
  })
    .respond('KilnList', listAnswer(stack12Nodes()))
    .respond('KilnRestack', restackAnswer())
    .respond('KilnLinks', linksAnswer())
  if (railway) host.railway = railway
  return host
}

module('Acceptance | the Railway PR environments', function (hooks) {
  setupApplicationTest(hooks)

  test('each pull request shows the state of its PR environment, with its URL and its logs', async function () {
    await startKiln(this.owner, pwaHost(fakeRailway(railwayEnvironments())))
    await visit('/?view=cards')

    const cards = new StackListHarness(ember()).cards
    await cards.railway(224).should.equal('Railway: Live')
    await cards.railway(226).should.equal('Railway: Building')
    await cards.railway(229).should.equal('Railway: Failed')
    await cards.railway(231).should.equal('')
    await cards.railwayLinks(224).should.eql([
      ['Open', 'https://lattice-pr-224.up.railway.app'],
      ['Logs', LOGS_224],
    ])
    await a11yAuditChecked()
  })

  test('with Railway off, the list shows no PR environment and has no error', async function () {
    await startKiln(this.owner, pwaHost(fakeRailway(railwayEnvironments(), null)))
    await visit('/?view=cards')

    await new StackListHarness(ember()).cards.railway(224).should.equal('')
    await a11yAuditChecked()
  })

  test('a failed read of Railway keeps the list, with no PR environment', async function () {
    await startKiln(this.owner, pwaHost(fakeRailway(new Error('Railway did not answer'))))
    await visit('/?view=cards')

    const cards = new StackListHarness(ember()).cards
    await cards.numbers.should.eql(['#231', '#229', '#226', '#224'])
    await cards.railway(224).should.equal('')
  })

  test('the account menu sets the project and the token, and the list then shows the environments', async function () {
    const railway = fakeRailway(railwayEnvironments(), null)
    await startKiln(this.owner, pwaHost(railway))
    await visit('/?view=cards')

    const menu = new DropdownMenuHarness('account')
    await menu.open()
    await menu.select('Railway PR environments')
    const settings = new RailwaySettingsHarness(ember())
    await settings.save('kiln-demo', 'rw_token')

    await value(() => railway.configured).should.eql([
      { projectId: 'kiln-demo', token: 'rw_token' },
    ])
    await settings.status.should.equal('Railway is on.')
    await a11yAuditChecked(new DialogHarness('railway').content!)
    await new DialogHarness('railway').close()
    await new StackListHarness(ember()).cards.railway(226).should.equal('Railway: Building')
  })

  test('Remove turns Railway off and the list shows no PR environment', async function () {
    const railway = fakeRailway(railwayEnvironments())
    await startKiln(this.owner, pwaHost(railway))
    await visit('/?view=cards')

    const menu = new DropdownMenuHarness('account')
    await menu.open()
    await menu.select('Railway PR environments')
    const settings = new RailwaySettingsHarness(ember())
    await settings.projectId.should.equal('kiln-demo')
    await settings.remove()

    await value(() => railway.configured).should.eql([null])
    await settings.status.should.equal('Railway is off.')
    await new DialogHarness('railway').close()
    await new StackListHarness(ember()).cards.railway(224).should.equal('')
  })

  test('a host with no Railway port has no Railway item in the account menu', async function () {
    await startKiln(this.owner, pwaHost())
    await visit('/')

    const menu = new DropdownMenuHarness('account')
    await menu.open()
    await value(() => menu.items).should.eql(['Sign out'])
    await menu.close()
  })

  test('Sign out deletes the Railway token', async function () {
    const railway = fakeRailway(railwayEnvironments())
    await startKiln(this.owner, pwaHost(railway))
    await visit('/')

    const menu = new DropdownMenuHarness('account')
    await menu.open()
    await menu.select('Sign out')

    await value(() => railway.configured).should.eql([null])
  })

  test('the repo of Railway matches the repo of GitHub in any case', async function () {
    const [live] = railwayEnvironments()
    const upper = { ...live!, pr: { ...live!.pr, repo: 'JoeGaudet/Ember-Lattice' } }
    await startKiln(this.owner, pwaHost(fakeRailway([upper])))
    await visit('/?view=cards')

    await new StackListHarness(ember()).cards.railway(224).should.equal('Railway: Live')
  })
})
