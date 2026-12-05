import { mockServices } from '@jig-ts/ember'
import UpdatePrompt from 'kiln/components/update-prompt'

/** FR-4: a new release waits for Reload. */
export const story = {
  name: 'Kiln/PWA/Update prompt',
  setup: mockServices(() => ({ pwa: { updateReady: true, reload() {} } })),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><UpdatePrompt /></div>
</template>
