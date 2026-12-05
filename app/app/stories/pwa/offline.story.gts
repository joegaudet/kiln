import { mockServices } from '@jig-ts/ember'
import Offline from 'kiln/components/offline'

/** FR-4: no network. The page shows no pull request data. */
export const story = {
  name: 'Kiln/PWA/Offline',
  setup: mockServices(() => ({ host: { canRetry: false, networkBack() {} } })),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><Offline /></div>
</template>
