import EmberApp from 'ember-cli/lib/broccoli/ember-app.js'
import { compatBuild } from '@embroider/compat'

export default async function (defaults) {
  const { buildOnce } = await import('@embroider/vite')
  const app = new EmberApp(defaults, {})
  return compatBuild(app, buildOnce, {
    // The Jig stories and their data (FakeHost) are not modules of the app. Only the Jig page and
    // the story tests import them, with a glob.
    staticAppPaths: ['stories'],
  })
}
