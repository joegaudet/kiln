import { mockServices } from '@jig-ts/ember'
import DemoNotice from 'kiln/components/demo-notice'

/** The demo of the site: what the demo shows, and the links to the app and to the site. */
export const story = {
  name: 'Kiln/Demo/Notice',
  setup: mockServices(() => ({
    host: { demo: { appUrl: '../app/', siteUrl: '../' } },
  })),
}

export const template = <template>
  <div class='kiln-shell kiln-story'><DemoNotice /></div>
</template>
