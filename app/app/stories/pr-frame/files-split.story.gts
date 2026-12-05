import type Owner from '@ember/owner'
import type { PlayContext } from '@jig-ts/ember'
import PrFrameView from 'kiln/components/pr-frame/index'
import type PreferencesService from 'kiln/services/preferences'
import { withPr } from 'kiln/stories/seed'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: 'files' as const,
}

const setup = async (context: { owner: object }): Promise<void> => {
  await withPr(model.ref)(context)
  const preferences = (context.owner as Owner).lookup('service:preferences') as PreferencesService
  preferences.setDiffView('split')
}

/**
 * FR-12: Files changed of #226 in the Split view, on a screen of 1,024 CSS px or more: the base
 * on the left and the head on the right.
 */
export const story = {
  name: 'Kiln/PrFrame/#226 Files changed, Split',
  setup,
  play: async ({ element, step }: PlayContext) => {
    await step('The diff shows pairs of lines', async () => {
      for (let tries = 0; tries < 40; tries++) {
        if (element.querySelector('[data-kind="pair"]')) return
        await new Promise(resolve => setTimeout(resolve, 50))
      }
      throw new Error('The diff shows no pair of lines')
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
