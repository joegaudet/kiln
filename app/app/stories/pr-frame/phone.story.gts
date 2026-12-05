import type { PlayContext } from '@jig-ts/ember'
import PrFrameView from 'kiln/components/pr-frame/index'
import { withPr } from 'kiln/stories/seed'
import { until } from './until.ts'
import { Tab } from 'kiln/enums'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 226 },
  tab: Tab.Files,
}

/**
 * FR-24: Files changed of #226 at 390 CSS px. The stack menu opens the rail, and the file list is
 * a menu over the unified diff.
 */
export const story = {
  name: 'Kiln/PrFrame/#226 Files changed, phone',
  setup: withPr(model.ref),
  parameters: { viewport: 'phone' },
  play: async ({ element, step }: PlayContext) => {
    await step('The stack menu opens the rail', async () => {
      const menu = await until(() => element.querySelector('[data-test-kiln-stack-menu]'))
      ;(menu as HTMLElement).click()
      await until(() => element.querySelectorAll('[data-test-kiln-rail-pr]')[3])
    })
    await step('The file list is a menu', async () => {
      await until(() => element.querySelector('[data-test-kiln-files-menu]'))
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story kiln-story-phone'><PrFrameView @model={{model}} /></div>
</template>
