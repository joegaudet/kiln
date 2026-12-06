import { mockServices } from '@jig-ts/ember'
import SignInScreen from 'kiln/components/sign-in'
import { signedOutHost } from './pwa.ts'

/** FR-3: after Sign out, the screen links the page where the user revokes the app. */
export const story = {
  name: 'Kiln/SignIn/PWA after Sign out',
  setup: mockServices(() => ({ host: signedOutHost({ signedOut: true }) })),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><SignInScreen /></div>
</template>
