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
module('Acceptance | the polish ladder strip and signal (FR-14, FR-15, NFR-8)', function (hooks) {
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

  test('the card of #226 shows 2 rung marks and "72 → 81" (FR-14)', async function () {
    await usePolish(this.owner)
    await visit('/?view=cards')
    const list = new StackListHarness(ember())

    await list.cards.ladder(226).should.eql({
      marks: 2,
      health: '72 → 81',
      mark: 'Restacked',
      due: false,
    })
    // FR-13: a pull request with no ladder has no strip and no error.
    await list.cards.ladder(231).should.equal(null)
    await list.cards.ladder(224).should.equal(null)
    // The ladder is a strip on the card, not a fifth signal.
    await list.cards
      .signals(229)
      .should.eql(['Review required', 'Checks fail', 'Up to date', 'Ready'])
    await a11yAuditChecked()
  })

  test('#229 with one commit after its last rung shows the mark Stale and a due round (FR-15)', async function () {
    await usePolish(this.owner)
    await visit('/?view=cards')
    const list = new StackListHarness(ember())

    await list.cards.ladder(229).should.eql({
      marks: 1,
      health: '70 → 74',
      mark: 'Stale',
      due: true,
    })
    await a11yAuditChecked()
  })

  test('#226 rebased onto a new base shows the mark Restacked and no due round (FR-15)', async function () {
    await usePolish(this.owner)
    await visit('/?view=cards')
    const list = new StackListHarness(ember())

    await list.cards.ladder(226).should.eql({
      marks: 2,
      health: '72 → 81',
      mark: 'Restacked',
      due: false,
    })
    await a11yAuditChecked()
  })

  test('a compare call that fails shows the strip with no stale mark (FR-15)', async function () {
    await usePolish(
      this.owner,
      polishRest().map(([operation]) => [operation, new Error('Not Found')] as const),
    )
    await visit('/?view=cards')
    const list = new StackListHarness(ember())

    await list.cards.ladder(229).should.eql({ marks: 1, health: '70 → 74', mark: '', due: false })
    await list.cards.ladder(226).should.eql({ marks: 2, health: '72 → 81', mark: '', due: false })
    await a11yAuditChecked()
  })

  test('the Graph view shows the ladder strip on each pull request too (FR-14, NFR-8)', async function () {
    await usePolish(this.owner)
    await visit('/?view=graph')
    const list = new StackListHarness(ember())

    await list.lanes.ladder(229).should.eql({
      marks: 1,
      health: '70 → 74',
      mark: 'Stale',
      due: true,
    })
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
