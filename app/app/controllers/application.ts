import Controller from '@ember/controller'
import { service } from '@ember/service'
import type HostService from 'kiln/services/host'

/** The frame of the app reads the host: the desktop window gets a title bar (NFR-1). */
export default class ApplicationController extends Controller {
  @service declare host: HostService
}

declare module '@ember/controller' {
  interface Registry {
    application: ApplicationController
  }
}
