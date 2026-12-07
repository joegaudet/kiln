import type { PlayContext } from '@jig-ts/harnessed'
import { StackPageHarness } from '@kiln/test-support'
import StackPage from 'kiln/components/stack-page/index'
import { polishHost, withStack } from 'kiln/stories/seed'

/**
 * FR-17 and FR-18: the stack page of Stack #12. Its pull requests link one PRD, so the page has
 * the title of the PRD. The plan panel shows each work item with the text of its requirements.
 */
export const story = {
  name: 'Kiln/StackPage/One plan',
  setup: withStack('joegaudet/ember-lattice', 12, () => polishHost()),
  play: async ({ env, step }: PlayContext) => {
    const page = new StackPageHarness(env)
    await step('The name of the stack is the title of its PRD', async () => {
      await page.title.should.equal('Lattice plan')
    })
    await step('The page has the four tiles', async () => {
      await page.tiles.should.eql([
        'Plan 2 work items',
        'Polish 2 of 4 with rounds',
        'Review 2 of 4 approved',
        'Checks 2 of 4 pass',
      ])
    })
    await step('The plan panel shows the text of each requirement', async () => {
      await page
        .requirementsOf('WI-7')
        .should.eql(['FR-1 A virtual package The grid renders only the rows in view & a buffer.'])
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'>
    <StackPage @repo='joegaudet/ember-lattice' @number={{12}} />
  </div>
</template>
