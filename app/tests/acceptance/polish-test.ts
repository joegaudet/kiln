import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import type Owner from '@ember/owner'
import { ember } from '@harnessed-ts/ember'
import { GridHarness } from '@ember-lattice/test-support'
import { polishRest } from '@kiln/host'
import { PrFrameHarness, StackListHarness } from '@kiln/test-support'
import { callsOf, fakeHost, startKiln, withPolish } from 'kiln/tests/helpers/kiln'
import { a11yAuditChecked } from 'kiln/tests/helpers/a11y-audit-checked'
import { value } from 'kiln/tests/helpers/value'

const tree = () => GridHarness.named(ember(), 'Created pull requests', [], 'treegrid')

async function usePolish(
  owner: Owner,
  rest: ReadonlyArray<readonly [string, { data: unknown } | Error]> = polishRest(),
) {
  return (await startKiln(owner, withPolish(fakeHost(), rest))).host
}

// The rows of the Tree: 0 the repo, 1 Stack #12, then #231, #229, #226 and #224.
module('Acceptance | the polish signal (FR-14, FR-15)', function (hooks) {
  setupApplicationTest(hooks)

  test('the Polish column of the Tree shows "Polish 81" with the count of rounds, and "No rounds" (FR-14)', async function () {
    const host = await usePolish(this.owner)

    await visit('/')

    await tree().cell(4, 'polish').text.should.contain('Polish 81')
    // The accessible name has the count of rounds.
    await tree().cell(4, 'polish').text.should.contain('2 rounds')
    await tree().cell(2, 'polish').text.should.contain('No rounds')
    await tree().cell(5, 'polish').text.should.contain('No rounds')
    await a11yAuditChecked()
    // One ladders query for the stack, then one compare call for each pull request with a ladder.
    await value(() => callsOf(host).slice(-3)).should.eql([
      'KilnLadders joegaudet',
      `${polishRest()[1]![0]} joegaudet`,
      `${polishRest()[0]![0]} joegaudet`,
    ])
  })

  test('#229 with a commit after its last round shows "Polish 74, due"; #226, rebased, shows no due (FR-15)', async function () {
    await usePolish(this.owner)
    await visit('/?view=cards')
    const list = new StackListHarness(ember())

    await list.cards.polish(229).should.equal('Polish 74, due')
    await list.cards.polish(226).should.equal('Polish 81')
    await list.cards.polish(231).should.equal('No rounds')
    await list.cards
      .signals(229)
      .should.eql([
        'Review required',
        'Checks fail',
        'Up to date',
        'Ready',
        'Polish 74, due, 1 round',
      ])
    await a11yAuditChecked()
  })

  test('a compare call that fails shows the health with no due (FR-15)', async function () {
    await usePolish(
      this.owner,
      polishRest().map(([operation]) => [operation, new Error('Not Found')] as const),
    )
    await visit('/?view=cards')
    const list = new StackListHarness(ember())

    await list.cards.polish(229).should.equal('Polish 74')
    await list.cards.polish(226).should.equal('Polish 81')
    await a11yAuditChecked()
  })

  test('the header of the PR frame and the stack rail show the polish signal (FR-14)', async function () {
    await usePolish(this.owner)
    await visit('/?view=cards')

    await new StackListHarness(ember()).openPr(229)

    const frame = new PrFrameHarness(ember())
    await frame.polish.word.should.equal('Polish 74, due')
    await frame.polish.name.should.equal('Polish 74, due, 1 round')
    await frame.signals.should.eql([
      'Review required',
      'Checks fail',
      'Up to date',
      'Ready',
      'Polish 74, due, 1 round',
    ])
    await frame.railPolish(226).should.equal('Polish 81')
    await frame.railPolish(231).should.equal('No rounds')
    await a11yAuditChecked()
  })
})
