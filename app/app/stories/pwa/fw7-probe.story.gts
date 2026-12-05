import type { PlayContext } from '@jig-ts/ember'
import { FakeClock } from '@kiln/host'
import Fw7Probe from 'kiln/components/fw7-probe'
import type ClockService from 'kiln/services/clock'
import { START } from 'kiln/stories/seed'
import { until } from 'kiln/stories/pr-frame/until'

/**
 * FW-7: the probe of the screens and the storage (#/fw7). On a phone, open it from the home
 * screen. The story reads the window of the Jig page, so its values depend on the browser.
 */
export const story = {
  name: 'Kiln/PWA/FW-7 probe',
  setup: ({ owner }: { owner: { lookup(name: string): unknown } }) => {
    ;(owner.lookup('service:clock') as ClockService).use(new FakeClock(START))
  },
  play: async ({ element, step }: PlayContext) => {
    await step('The probe reads its markers', async () => {
      await until(() => {
        const marker = element.querySelector('[data-test-kiln-fw7-marker="IndexedDB"]')
        return marker?.textContent?.trim() === 'Kiln reads the marker' ? null : marker
      })
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><Fw7Probe /></div>
</template>
