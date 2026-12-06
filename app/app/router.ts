import EmberRouter from '@embroider/router'
import config from 'kiln/config/environment'
import { kilnRoutes } from 'kiln/route-map'

export default class Router extends EmberRouter {
  location = config.locationType
  rootURL = config.rootURL
}

Router.map(kilnRoutes)
