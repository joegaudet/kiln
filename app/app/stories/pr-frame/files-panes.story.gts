import type { PlayContext } from '@jig-ts/ember'
import PrFrameView from 'kiln/components/pr-frame/index'
import { withPr } from 'kiln/stories/seed'
import { until } from './until.ts'
import { Tab } from 'kiln/enums'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: Tab.Files,
}

/**
 * FR-25: Files changed of #226 at 626 CSS px. The file list is next to the diff, and the stack
 * rail is in the stack menu.
 */
export const story = {
  name: 'Kiln/PrFrame/#226 Files changed, two panes',
  setup: withPr(model.ref),
  parameters: { viewport: 'tablet' },
  play: async ({ element, step }: PlayContext) => {
    await step('The file list is next to the diff', async () => {
      await until(() => element.querySelectorAll('[data-test-kiln-tree-file]')[6])
    })
    await step('The stack menu says the place of #226', async () => {
      const menu = await until(() => element.querySelector('[data-test-kiln-stack-menu]'))
      if (menu.textContent?.trim() !== 'Stack #12, 2 of 4')
        throw new Error(`The stack menu says: ${menu.textContent}`)
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story kiln-story-panes'><PrFrameView @model={{model}} /></div>
</template>
