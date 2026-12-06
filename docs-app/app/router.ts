import EmberRouter from '@embroider/router'
import config from 'docs-app/config/environment'
import { PAGES } from 'docs-app/pages'

export default class Router extends EmberRouter {
  location = config.locationType
  rootURL = config.rootURL
}

Router.map(function () {
  for (const { route } of PAGES) if (route !== 'index') this.route(route)
})
