import type { PlayContext } from '@jig-ts/harnessed'
import { StackListHarness } from '@kiln/test-support'
import { polishHost, withList } from 'kiln/stories/seed'
import ListStage from './list-stage.gts'
import { View } from 'kiln/enums'

/**
 * FR-14 and FR-15: the ladder strip of each card of stack #12. #226 has 2 rounds and moved onto a
 * new base, #229 has one commit after its round, and #224 and #231 have no ladder.
 */
export const story = {
  name: 'Kiln/StackList/Ladder strip',
  setup: withList(() => polishHost()),
  play: async ({ env, step }: PlayContext) => {
    const list = new StackListHarness(env)
    await step('A stale ladder has the mark Stale and a due round', async () => {
      await list.cards
        .ladder(229)
        .should.eql({ marks: 1, health: '70 → 74', mark: 'Stale', due: true })
    })
    await step('A restacked ladder has the mark Restacked and no due round', async () => {
      await list.cards
        .ladder(226)
        .should.eql({ marks: 2, health: '72 → 81', mark: 'Restacked', due: false })
    })
    await step('A branch with no ladder has no strip', async () => {
      await list.cards.ladder(231).should.equal(null)
    })
  },
}

export const template = <template><ListStage @view={{View.Cards}} /></template>
