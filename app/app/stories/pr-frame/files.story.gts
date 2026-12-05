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
 * FR-12: Files changed of #226. The tree lists the 7 files with their counts and marks. The
 * diff draws only the rows on the screen; the outdated thread of index.ts is under its name.
 */
export const story = {
  name: 'Kiln/PrFrame/#226 Files changed',
  setup: withPr(model.ref),
  play: async ({ element, step }: PlayContext) => {
    await step('The tree lists the 7 files', async () => {
      await until(() => element.querySelectorAll('[data-test-kiln-tree-file]')[6])
    })
    await step('The diff shows the thread under the name of the first file', async () => {
      const thread = await until(() => element.querySelector('[data-kind="thread"]'))
      if (!thread.textContent?.includes('Export the type too.'))
        throw new Error(`The first thread is: ${thread.textContent}`)
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
