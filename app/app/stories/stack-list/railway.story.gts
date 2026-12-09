import type { PlayContext } from '@jig-ts/harnessed'
import { StackListHarness } from '@kiln/test-support'
import { railwayHost, withList } from 'kiln/stories/seed'
import ListStage from './list-stage.gts'
import { View } from 'kiln/enums'

/**
 * The Railway PR environments of Stack #12: #224 is live, #226 builds, #229 failed, and #231 has
 * none. Each one links its URL and the page of its logs in the Railway dashboard.
 */
export const story = {
  name: 'Kiln/StackList/Railway PR environments',
  setup: withList(railwayHost),
  play: async ({ env, step }: PlayContext) => {
    const cards = new StackListHarness(env).cards
    await step('#224 is live', () => cards.railway(224).should.equal('Railway: Live'))
    await step('#229 failed', () => cards.railway(229).should.equal('Railway: Failed'))
    await step('#231 has no environment', () => cards.railway(231).should.equal(''))
  },
}

export const template = <template><ListStage @view={{View.Cards}} /></template>
