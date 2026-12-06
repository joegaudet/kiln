import type { PlayContext } from '@jig-ts/harnessed'
import { StackListHarness } from '@kiln/test-support'
import { polishHost, withList } from 'kiln/stories/seed'
import ListStage from './list-stage.gts'
import { View } from 'kiln/enums'

/**
 * FR-14 and FR-15: the polish signal of stack #12 in Cards. #226 has 2 rounds and moved onto a new
 * base, #229 has one commit after its round, and #224 and #231 have no ladder.
 */
export const story = {
  name: 'Kiln/StackList/Polish signal',
  setup: withList(() => polishHost()),
  play: async ({ env, step }: PlayContext) => {
    const list = new StackListHarness(env)
    await step('A stale ladder is due', async () => {
      await list.cards.polish(229).should.equal('Polish 74, due')
    })
    await step('A restacked ladder shows no due', async () => {
      await list.cards.polish(226).should.equal('Polish 81')
    })
    await step('A branch with no ladder has no rounds', async () => {
      await list.cards.polish(231).should.equal('No rounds')
    })
  },
}

export const template = <template><ListStage @view={{View.Cards}} /></template>
