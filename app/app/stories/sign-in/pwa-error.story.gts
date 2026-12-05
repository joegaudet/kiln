import { mockServices } from '@jig-ts/ember'
import SignInScreen from 'kiln/components/sign-in'
import { signedOutHost } from './pwa.ts'

/** FR-3: a callback with a state that the PWA did not make. */
export const story = {
  name: 'Kiln/SignIn/PWA with an error',
  setup: mockServices(() => ({
    host: signedOutHost({ error: 'The sign-in did not come from this page. Sign in again.' }),
  })),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><SignInScreen /></div>
</template>
