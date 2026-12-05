import type { PlayContext } from '@jig-ts/ember'
import PrFrameView from 'kiln/components/pr-frame/index'
import { withPr } from 'kiln/stories/seed'
import { until } from './until.ts'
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
  play: async ({ element, step }: PlayContext) => {
    await step('The rail is next to the pull request', async () => {
      await until(() => element.querySelector('[data-layout="panes"] [data-test-kiln-rail]'))
    })
    await step('The chips take the place of the plan panel', async () => {
      await until(() => element.querySelectorAll('[data-test-kiln-link-chip]')[2])
      if (element.querySelector('[data-test-kiln-plan-panel]'))
        throw new Error('The two panes show the plan panel')
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story kiln-story-panes'><PrFrameView @model={{model}} /></div>
</template>
