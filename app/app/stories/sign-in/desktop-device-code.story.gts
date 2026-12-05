import type { PlayContext } from '@jig-ts/harnessed'
import { GhSignInHarness } from '@kiln/test-support'
import GhSignIn from 'kiln/components/gh-sign-in'
import { storyHost, withDesktop } from 'kiln/stories/seed'

/**
 * FR-2 and DEC-25: the sign-in with the Kiln GitHub App on the desktop. The screen shows the code
 * to enter on GitHub, and waits until the user approves the app. The play function uses the harness
 * of the tests, in the env of the Jig page.
 */
export const story = {
  name: 'Kiln/SignIn/Desktop with the code of the Kiln GitHub App',
  setup: withDesktop(() => storyHost(undefined, [])),
  play: async ({ env, step }: PlayContext) => {
    const screen = new GhSignInHarness(env)
    await step('Sign in with the Kiln GitHub App', () => screen.signInWithApp())
    await step('The screen shows the code', () => screen.userCode.should.equal('WDJB-MJHT'))
  },
}

export const template = <template>
  <div class='kiln-shell kiln-story'><GhSignIn /></div>
</template>
