import type { PlayContext } from '@jig-ts/harnessed'
import { PrFrameHarness } from '@kiln/test-support'
import PrFrameView from 'kiln/components/pr-frame/index'
import { withPr } from 'kiln/stories/seed'
import { Tab } from 'kiln/enums'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: Tab.Conversation,
}

/**
 * FR-25: #226 at 626 CSS px, the inner screen of the iPhone Duo. The stack rail is next to the
 * pull request, and link chips take the place of the plan panel.
 */
export const story = {
  name: 'Kiln/PrFrame/#226 Two panes',
  setup: withPr(model.ref),
  parameters: { viewport: 'tablet' },
  play: async ({ env, step }: PlayContext) => {
    const frame = new PrFrameHarness(env)
    await step('The rail is next to the pull request', async () => {
      await frame.layout.should.equal('panes')
      await frame.rail.should.have.length(4)
    })
    await step('The chips take the place of the plan panel', async () => {
      await frame.chips.should.eql(['LAT-42', 'WI-8', 'ADR-0003'])
      await frame.plan.should.eql([])
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story kiln-story-panes'><PrFrameView @model={{model}} /></div>
</template>
