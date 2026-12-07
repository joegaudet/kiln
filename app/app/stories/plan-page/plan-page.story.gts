import type { PlayContext } from '@jig-ts/harnessed'
import { PlanPageHarness } from '@kiln/test-support'
import PlanPage from 'kiln/components/plan-page/index'
import { polishHost, withList } from 'kiln/stories/seed'

/**
 * FR-19: the Plan page of the Lattice plan. Each work item shows its pull requests, and each
 * pull request with a polish round shows its ladder.
 */
export const story = {
  name: 'Kiln/PlanPage/Lattice plan',
  setup: withList(() => polishHost()),
  play: async ({ env, step }: PlayContext) => {
    const page = new PlanPageHarness(env)
    await step('The title is the title of the PRD', async () => {
      await page.title.should.equal('Lattice plan')
    })
    await step('Each work item shows its pull requests and their ladders', async () => {
      await page.items.should.eql([
        { title: 'WI-7 Add the virtual package', prs: ['#224'], ladders: 0 },
        { title: 'WI-8 Port the virtualizer tests', prs: ['#229', '#226'], ladders: 2 },
      ])
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'>
    <PlanPage @repo='joegaudet/ember-lattice' @planKey='prd/2026-12-01-lattice-plan' />
  </div>
</template>
