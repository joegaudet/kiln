import { mockServices } from '@jig-ts/ember'
import AccountMenu from 'kiln/components/account-menu'

/** FR-3 and FR-4: the login of the sign-in, Install Kiln and Sign out. */
export const story = {
  name: 'Kiln/PWA/Account menu',
  setup: mockServices(() => ({
    host: {
      accounts: [{ login: 'joegaudet', source: 'app' }],
      appAccount: 'joegaudet',
      signOut() {},
    },
    pwa: { ios: false, installable: true, install() {} },
  })),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><AccountMenu /></div>
</template>
