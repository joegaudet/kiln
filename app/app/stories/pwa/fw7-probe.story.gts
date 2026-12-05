import type { PlayContext } from '@jig-ts/harnessed'
import { Fw7Harness } from '@kiln/test-support'
import { FakeClock } from '@kiln/host'
import Fw7Probe from 'kiln/components/fw7-probe'
import type ClockService from 'kiln/services/clock'
import { START } from 'kiln/stories/seed'

/**
 * FW-7: the probe of the screens and the storage (#/fw7). On a phone, open it from the home
 * screen. The story reads the window of the Jig page, so its values depend on the browser.
 */
export const story = {
  name: 'Kiln/PWA/FW-7 probe',
  setup: ({ owner }: { owner: { lookup(name: string): unknown } }) => {
    ;(owner.lookup('service:clock') as ClockService).use(new FakeClock(START))
  },
  play: async ({ env, step }: PlayContext) => {
    const probe = new Fw7Harness(env)
    await step('The probe reads its markers', () =>
      probe.marker('IndexedDB').should.not.equal('Kiln reads the marker'),
    )
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><Fw7Probe /></div>
</template>
