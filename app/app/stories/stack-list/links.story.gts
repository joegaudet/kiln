import type { PlayContext } from '@jig-ts/harnessed'
import { LinksDialogHarness, StackListHarness } from '@kiln/test-support'
import { withList } from 'kiln/stories/seed'
import ListStage from './list-stage.gts'
import { View } from 'kiln/enums'

/**
 * FR-7: #226 says "Fixes LAT-42", and the links file of ember-lattice maps LAT-42 to WI-8 of the
 * Lattice plan. Its chip opens the links dialog. The play function uses the harnesses of
 * the tests, in the env of the Jig page.
 */
export const story = {
  name: 'Kiln/StackList/Links of #226',
  setup: withList(),
  play: async ({ env, step }: PlayContext) => {
    const list = new StackListHarness(env)
    await step('Select the chip LAT-42 of #226', () => list.openLinksOf(226))
    await step('The dialog shows WI-8 of the Lattice plan', () =>
      new LinksDialogHarness(env).rows.should.deep.include([
        'Work item',
        'WI-8 Port the virtualizer tests in the PRD Lattice plan',
      ]),
    )
  },
}

export const template = <template><ListStage @view={{View.Cards}} /></template>
