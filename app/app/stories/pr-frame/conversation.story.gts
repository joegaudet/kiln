import type { PlayContext } from '@jig-ts/ember'
import PrFrameView from 'kiln/components/pr-frame/index'
import { withPr } from 'kiln/stories/seed'
import { Tab } from 'kiln/enums'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: Tab.Conversation,
}

/**
 * FR-9: #226 in the PR frame. The header says "2 of 4 in stack #12" and has the four signals.
 * The rail has the four pull requests of the stack, and the plan panel has the links of FR-7.
 */
export const story = {
  name: 'Kiln/PrFrame/#226 Conversation',
  setup: withPr(model.ref),
  play: async ({ element, step }: PlayContext) => {
    await step('The header has the place in the stack', async () => {
      const position = element.querySelector('[data-test-kiln-pr-frame-position]')
      if (position?.textContent?.trim() !== '2 of 4 in stack #12')
        throw new Error(`The header says: ${position?.textContent}`)
    })
    await step('The rail marks #226 as the current page', async () => {
      const current = element.querySelector('[data-test-kiln-rail-pr][aria-current="page"]')
      if (!current?.textContent?.includes('#226 Port the virtualizer test file'))
        throw new Error(`The rail marks: ${current?.textContent}`)
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
