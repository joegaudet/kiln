import GhSignIn from 'kiln/components/gh-sign-in'
import { storyHost, withDesktop } from 'kiln/stories/seed'

/** FR-2: the desktop app with no github.com account in gh. */
export const story = {
  name: 'Kiln/SignIn/Desktop with no gh account',
  setup: withDesktop(() => storyHost(undefined, [])),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><GhSignIn /></div>
</template>
