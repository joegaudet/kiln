import type { PlayContext } from '@jig-ts/harnessed'
import { GridHarness } from '@ember-lattice/test-support'
import { perfList } from 'kiln/stories/seed'
import ListStage from 'kiln/stories/stack-list/list-stage'
import { View } from 'kiln/enums'

/**
 * NFR-5: Created with 100 open pull requests in 12 repos. `scripts/perf.mjs` measures the time
 * from the request of the page to the rows on the screen.
 */
export const story = {
  name: 'Kiln/Perf/Created, 100 pull requests',
  setup: perfList(),
  play: async ({ env, step }: PlayContext) => {
    const tree = GridHarness.named(env, 'Created pull requests', [], 'treegrid')
    await step('The Tree shows the rows of the list', () => tree.rowCount.should.be.above(0))
  },
}

export const template = <template><ListStage @view={{View.Tree}} /></template>
