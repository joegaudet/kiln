import { mockServices } from '@jig-ts/ember'
import Offline from 'kiln/components/offline'

/** FR-4: the server did not answer the refresh of the sign-in, so Try again shows. */
export const story = {
  name: 'Kiln/PWA/Offline with Try again',
  setup: mockServices(() => ({ host: { canRetry: true, networkBack() {} } })),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><Offline /></div>
</template>
