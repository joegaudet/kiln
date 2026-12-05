import type { PlayContext } from '@jig-ts/ember'
import { perfList } from 'kiln/stories/seed'
import ListStage from 'kiln/stories/stack-list/list-stage'
import { until } from 'kiln/stories/pr-frame/until'
import { View } from 'kiln/enums'

/**
 * NFR-5: Created with 100 open pull requests in 12 repos. `scripts/perf.mjs` measures the time
 * from the request of the page to the rows on the screen.
 */
export const story = {
  name: 'Kiln/Perf/Created, 100 pull requests',
  setup: perfList(),
  play: async ({ element, step }: PlayContext) => {
    await step('The Tree shows the rows of the list', async () => {
      await until(() => element.querySelector('[data-test-kiln-stack-list] [role="row"]'))
    })
  },
}

export const template = <template><ListStage @view={{View.Tree}} /></template>
