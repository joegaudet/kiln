import type { PlayContext } from '@jig-ts/harnessed'
import { PlanPageHarness, StoryStickHarness } from '@kiln/test-support'
import PlanPage from 'kiln/components/plan-page/index'
import { withStack5 } from 'kiln/stories/seed'
import WithPlanStick from 'kiln/stories/plan-page/plan-stick'

const PLAN = 'prd/2026-12-01-playwright-driver'

/**
 * The board Plan of the design canvas: the plan "Playwright driver" of Stack #5 of
 * joegaudet/harnessed, with the forecast of the history of HAR, the story stick with WI-3
 * selected, and the work items with their pull requests and ladders.
 */
export const story = {
  name: 'Kiln/PlanPage/Playwright driver',
  // Stack #5 links this plan, so the setup reads its PRD page with the stack.
  setup: withStack5(),
  play: async ({ env, step }: PlayContext) => {
    const page = new PlanPageHarness(env)
    await step('The forecast says when what is left lands', async () => {
      await page.forecast.should.equal('What is left lands in 1 to 3 weeks, most likely 1.5.')
      await page.chances.should.eql([
        'Within 1 week 10%',
        'Within 2 weeks 67%',
        'Within 3 weeks 90%',
      ])
    })
    await step('The selected bar links to its issue', async () => {
      await new StoryStickHarness(env).issueLink.should.equal('Open HAR-62')
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'>
    <WithPlanStick @item='WI-3' as |stick|>
      <PlanPage @repo='joegaudet/harnessed' @planKey={{PLAN}} @stick={{stick}} />
    </WithPlanStick>
  </div>
</template>
