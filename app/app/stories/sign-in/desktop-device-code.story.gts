import type { PlayContext } from '@jig-ts/ember'
import GhSignIn from 'kiln/components/gh-sign-in'
import { storyHost, withDesktop } from 'kiln/stories/seed'

/** Waits until `find` gives an element, for at most 2 s. */
async function until(find: () => Element | null): Promise<Element> {
  for (let tries = 0; tries < 40; tries++) {
    const found = find()
    if (found !== null) return found
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new Error('The story did not show the element')
}

/**
 * FR-2 and DEC-25: the sign-in with the Kiln GitHub App on the desktop. The screen shows the code
 * to enter on GitHub, and waits until the user approves the app. The play function works in the
 * Jig page too, so it uses the DOM, not a harness of the tests.
 */
export const story = {
  name: 'Kiln/SignIn/Desktop with the code of the Kiln GitHub App',
  setup: withDesktop(() => storyHost(undefined, [])),
  play: async ({ element, step }: PlayContext) => {
    await step('Sign in with the Kiln GitHub App', async () => {
      const buttons = [...element.querySelectorAll('button')]
      const button = buttons.find(b => b.textContent?.includes('Sign in with the Kiln GitHub App'))
      if (button === undefined) throw new Error('No button Sign in with the Kiln GitHub App')
      button.click()
    })
    await step('The screen shows the code', async () => {
      const code = await until(() => element.querySelector('[data-test-kiln-device-code]'))
      if (code.textContent?.trim() !== 'WDJB-MJHT')
        throw new Error(`The code is ${code.textContent}`)
    })
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><GhSignIn /></div>
</template>
