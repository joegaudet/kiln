// The entry of the stories page. It is outside app/, so the app does not load it.
import compatModules from '@embroider/virtual/compat-modules'
import { startJig } from '@jig-ts/ember'
import { harnessed } from '@jig-ts/harnessed'
import { configure } from '@harnessed-ts/core'
import '@harnessed-ts/should/register'
import App from 'kiln/app'
import config from 'kiln/config/environment'
import { kilnRoutes } from 'kiln/route-map'
import { allStories } from './stories.ts'

// The play functions read the page with the Kiln harnesses (rebuild WI-4), as the tests do:
// `testId('x')` finds `data-test-x`, and a `should` retries until the story shows the value.
configure({ testIdAttribute: 'data-test-*', retryAssertions: true })

// The Jig theme tool sets `data-theme` on <html>. Joinery puts its dark tokens on `.dark`.
const root = document.documentElement
new MutationObserver(() => root.classList.toggle('dark', root.dataset['theme'] === 'dark')).observe(
  root,
  { attributes: true, attributeFilter: ['data-theme'] },
)

void startJig({
  App,
  config,
  modules: compatModules,
  title: 'Kiln',
  themes: ['light', 'dark'],
  stories: allStories,
  // The links of the list and of the PR frame render in a story, and go nowhere.
  routes: kilnRoutes,
  // Gives each play function the env of the harnesses: real user events, and a settled Ember.
  plugins: [harnessed()],
})
