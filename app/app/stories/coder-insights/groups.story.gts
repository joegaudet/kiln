import type { PlayContext } from '@jig-ts/harnessed'
import { CoderInsightsHarness } from '@kiln/test-support'
import CoderInsights from 'kiln/components/coder-insights/index'
import { withList } from 'kiln/stories/seed'
import { insightsHost } from './hosts.ts'

/**
 * FR-23: the Coder insights screen of ember-lattice. The open insight pull request #250 sets its
 * listed group to Open, and the recorded Open of #241 shows Merged, because #241 is not open.
 */
export const story = {
  name: 'Kiln/CoderInsights/Groups',
  setup: withList(insightsHost),
  play: async ({ env, step }: PlayContext) => {
    const screen = new CoderInsightsHarness(env)
    await step('The open insight pull request sets its group to Open', async () => {
      await screen.stateOf('A raw color in the CSS').should.equal('Open')
    })
    await step('A recorded Open with no open pull request shows Merged', async () => {
      await screen.stateOf('A console.log stays in src').should.equal('Merged')
    })
    await step('The desktop app shows no PWA note', async () => {
      await screen.runNote.should.equal('')
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'>
    <CoderInsights @repo='joegaudet/ember-lattice' />
  </div>
</template>
