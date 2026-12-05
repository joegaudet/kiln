import { mockServices } from '@jig-ts/ember'
import SignInScreen from 'kiln/components/sign-in'
import { signedOutHost } from './pwa.ts'

/** FR-3: the sign-in screen of the PWA. */
export const story = {
  name: 'Kiln/SignIn/PWA',
  setup: mockServices(() => ({ host: signedOutHost() })),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><SignInScreen /></div>
</template>
