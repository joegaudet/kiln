import type Owner from '@ember/owner'
import type { PlayContext } from '@jig-ts/harnessed'
import { FilesHarness } from '@kiln/test-support'
import PrFrameView from 'kiln/components/pr-frame/index'
import type PreferencesService from 'kiln/services/preferences'
import { withPr } from 'kiln/stories/seed'
import { DiffView } from '@kiln/pr'
import { Tab } from 'kiln/enums'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: Tab.Files,
}

const setup = async (context: { owner: object }): Promise<void> => {
  await withPr(model.ref)(context)
  const preferences = (context.owner as Owner).lookup('service:preferences') as PreferencesService
  preferences.setDiffView(DiffView.Split)
}

/**
 * FR-12: Files changed of #226 in the Split view, on a screen of 1,024 CSS px or more: the base
 * on the left and the head on the right.
 */
export const story = {
  name: 'Kiln/PrFrame/#226 Files changed, Split',
  setup,
  play: async ({ env, step }: PlayContext) => {
    const files = new FilesHarness(env)
    await step('The diff shows pairs of lines', () => files.drawnKinds.should.include('pair'))
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
