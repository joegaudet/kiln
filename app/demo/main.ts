// The entry of the demo of the site (/kiln/demo/). It is outside app/, so the app does not load it,
// and the build of the PWA has no FakeHost. The host service finds `window.kilnDemo` and starts on
// it in the place of the sign-in: the recorded answers of the stories, and no network.
import Application from 'kiln/app'
import config from 'kiln/config/environment'
import { siteDemo } from 'kiln/stories/seed'

window.kilnDemo = siteDemo()
Application.create(config.APP)
