import type { PlayContext } from '@jig-ts/ember'
import PrFrameView from 'kiln/components/pr-frame/index'
import { withPr } from 'kiln/stories/seed'

const model = {
  ref: { owner: 'joegaudet', repo: 'ember-lattice', number: 229 },
  tab: 'checks' as const,
}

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
 * FR-11: the checks of #229. The failed job is open, with its annotation and the last 200 lines
 * of its log, which the desktop reads.
 */
export const story = {
  name: 'Kiln/PrFrame/#229 Checks',
  setup: withPr(model.ref),
  play: async ({ element, step }: PlayContext) => {
    await step('The failed job shows the end of its log', async () => {
      const last = await until(() =>
        [...element.querySelectorAll('[data-test-kiln-check-log-line]')].at(-1),
      )
      if (!last.textContent?.includes('Process completed with exit code 1.'))
        throw new Error(`The last line of the log is: ${last.textContent}`)
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><PrFrameView @model={{model}} /></div>
</template>
