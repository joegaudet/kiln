import type { PlayContext } from '@jig-ts/harnessed'
import { FilesHarness } from '@kiln/test-support'
import PrFrameView from 'kiln/components/pr-frame/index'
import { withPr } from 'kiln/stories/seed'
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
  play: async ({ env, step }: PlayContext) => {
    const files = new FilesHarness(env)
    await step('The tree lists the 7 files', () => files.tree.should.have.length(7))
    await step('The diff shows the thread under the name of the first file', () =>
      files.threads.should.include(
        'Outdated thread, first on line 3 octo-reviewer Export the type too.',
      ),
    )
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
