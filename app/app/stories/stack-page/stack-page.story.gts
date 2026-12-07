import type { PlayContext } from '@jig-ts/harnessed'
import { StackPageHarness } from '@kiln/test-support'
import StackPage from 'kiln/components/stack-page/index'
import { withStack5 } from 'kiln/stories/seed'

/**
 * FR-17 and FR-18, board Main: Stack #5 of joegaudet/harnessed. Its pull requests link the plan
 * "Playwright driver", so the page has its title, the forecast of the plan in the Plan tile, and
 * the plan panel with the work items, the requirements and the decisions.
 */
export const story = {
  name: 'Kiln/StackPage/Stack #5 with its plan',
  setup: withStack5(),
  play: async ({ env, step }: PlayContext) => {
    const page = new StackPageHarness(env)
    await step('The name of the stack is the title of its PRD', async () => {
      await page.title.should.equal('Playwright driver')
    })
    await step('The Plan tile gives the forecast of the plan', async () => {
      await page.tiles.should.contain('Plan 1 to 3 weeks most likely 1.5')
    })
    await step('The requirements have the state of their pull request', async () => {
      await page.coverage.should.equal('7 of 9 covered')
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'>
    <StackPage @repo='joegaudet/harnessed' @number={{5}} />
  </div>
</template>
