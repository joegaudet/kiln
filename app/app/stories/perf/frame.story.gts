import type { PlayContext } from '@jig-ts/harnessed'
import { ConversationHarness, PrFrameHarness } from '@kiln/test-support'
import PrFrameView from 'kiln/components/pr-frame/index'
import { perfPr } from 'kiln/stories/seed'
import { Tab } from 'kiln/enums'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: Tab.Conversation,
}

/** NFR-5: a pull request in the PR frame: the header and the first tab, with no blank frame. */
export const story = {
  name: 'Kiln/Perf/PR frame',
  setup: perfPr(model.ref),
  play: async ({ env, step }: PlayContext) => {
    const frame = new PrFrameHarness(env)
    await step('The header and Conversation show', async () => {
      await frame.title.should.not.equal('')
      await new ConversationHarness(env).should.not.be.absent()
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
