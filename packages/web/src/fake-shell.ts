// A service worker container with no browser, for the tests of the page and of the app (FR-4).
// It acts as navigator.serviceWorker does for one registration of /sw.js.
// https://developer.mozilla.org/docs/Web/API/ServiceWorkerRegistration
import type { ShellContainer } from './pwa.ts'

export class FakeShellWorker extends EventTarget {
  state = 'installing'
  /** Each message of the page to this worker. */
  readonly messages: unknown[] = []

  postMessage(message: unknown): void {
    this.messages.push(message)
  }

  become(state: string): void {
    this.state = state
    this.dispatchEvent(new Event('statechange'))
  }
}

export class FakeShellRegistration extends EventTarget {
  installing: FakeShellWorker | null = null
  waiting: FakeShellWorker | null = null

  /** A new version of sw.js: it installs, then waits. */
  update(): FakeShellWorker {
    const worker = new FakeShellWorker()
    this.installing = worker
    this.dispatchEvent(new Event('updatefound'))
    this.installing = null
    this.waiting = worker
    worker.become('installed')
    return worker
  }
}

export class FakeShellContainer extends EventTarget implements ShellContainer {
  controller: unknown
  readonly registration = new FakeShellRegistration()
  /** The arguments of each call of `register`. */
  readonly registered: Array<[string, { scope: string }]> = []

  /**
   * @param controlled a version of the shell controls the page: false at the first install.
   * @param waiting a new version waits when the page opens.
   */
  constructor({ controlled = true, waiting = false } = {}) {
    super()
    this.controller = controlled ? {} : null
    if (waiting) this.registration.waiting = new FakeShellWorker()
  }

  async register(url: string, options: { scope: string }): Promise<FakeShellRegistration> {
    this.registered.push([url, options])
    return this.registration
  }

  /** The waiting version takes over the page. */
  takeOver(): void {
    this.dispatchEvent(new Event('controllerchange'))
  }
}
