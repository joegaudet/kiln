import type { PlayContext } from '@jig-ts/ember'
import PrFrameView from 'kiln/components/pr-frame/index'
import { perfPr } from 'kiln/stories/seed'
import { until } from 'kiln/stories/pr-frame/until'
import { Tab } from 'kiln/enums'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: Tab.Conversation,
}

/** NFR-5: a pull request in the PR frame: the header and the first tab, with no blank frame. */
export const story = {
  name: 'Kiln/Perf/PR frame',
  setup: perfPr(model.ref),
  play: async ({ element, step }: PlayContext) => {
    await step('The header and Conversation show', async () => {
      await until(() => element.querySelector('[data-test-kiln-pr-frame-title]'))
      await until(() => element.querySelector('.kiln-pr-panel'))
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
