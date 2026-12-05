import type { PlayContext } from '@jig-ts/ember'
import { withList } from 'kiln/stories/seed'
import ListStage from './list-stage.gts'
import { View } from 'kiln/enums'

/** Waits until `find` gives an element, for at most 2 s. */
async function until(find: () => Element | null | undefined): Promise<Element> {
  for (let tries = 0; tries < 40; tries++) {
    const found = find()
    if (found) return found
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new Error('The story did not show the element')
}

/**
 * FR-7: #226 says "Fixes LAT-42", and the links file of ember-lattice maps LAT-42 to WI-8 of the
 * Lattice plan. Its chip opens the links dialog. The play function works in the Jig page too, so
 * it uses the DOM, not a harness of the tests.
 */
export const story = {
  name: 'Kiln/StackList/Links of #226',
  setup: withList(),
  play: async ({ element, step }: PlayContext) => {
    await step('Select the chip LAT-42', async () => {
      const chip = await until(() =>
        [...element.querySelectorAll<HTMLElement>('[data-test-kiln-link-chip]')].find(
          button => button.textContent?.trim() === 'LAT-42',
        ),
      )
      ;(chip as HTMLElement).click()
    })
    await step('The dialog shows WI-8 of the Lattice plan', async () => {
      const dialog = await until(() => element.querySelector('[data-test-kiln-links-dialog]'))
      if (!dialog.textContent?.includes('WI-8 Port the virtualizer tests'))
        throw new Error(`The dialog says: ${dialog.textContent}`)
    })
  },
}

export const template = <template><ListStage @view={{View.Cards}} /></template>
