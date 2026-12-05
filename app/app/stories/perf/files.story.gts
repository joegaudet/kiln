import type { PlayContext } from '@jig-ts/ember'
import PrFrameView from 'kiln/components/pr-frame/index'
import { perfPr } from 'kiln/stories/seed'
import { until } from 'kiln/stories/pr-frame/until'
import { Tab } from 'kiln/enums'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: Tab.Files,
}

/**
 * NFR-5: Files changed with 3,000 changed lines in 40 files. The diff draws only the rows on the
 * screen. `scripts/perf.mjs` measures the first screen and the frames of a scroll.
 */
export const story = {
  name: 'Kiln/Perf/Files changed, 3,000 lines',
  setup: perfPr(model.ref),
  play: async ({ element, step }: PlayContext) => {
    await step('The diff has the rows of 40 files', async () => {
      const diff = await until(() => element.querySelector('[data-test-kiln-diff]'))
      await until(() => element.querySelector('[data-test-kiln-diff-row]'))
      const rows = Number(diff.getAttribute('data-rows'))
      if (rows < 3040) throw new Error(`The diff has ${rows} rows`)
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
