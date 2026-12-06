import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { waitForPromise } from '@ember/test-waiters'
import {
  isIos,
  isStandalone,
  registerShell,
  type BrowserTraits,
  type InstallPrompt,
  type Shell,
  type ShellContainer,
} from '@kiln/web'
import config from 'kiln/config/environment'
import type HostService from 'kiln/services/host'

/** What the PWA reads from the browser. A test gives a fake one (`tests/helpers/pwa.ts`). */
export interface PwaEnv {
  /** `navigator.serviceWorker`, or null when this build has no service worker. */
  container: ShellContainer | null
  /** The window: the events `online`, `offline` and `beforeinstallprompt`. */
  events: EventTarget
  /** `navigator.onLine` at the start. */
  online: boolean
  ios: boolean
  /** The page opened from the home screen. */
  standalone: boolean
  reload: () => void
}

/**
 * The PWA side of the page (FR-4): the service worker of the shell, the update prompt, the
 * network state and the install item. The desktop build does not start it.
 */
export default class PwaService extends Service {
  @service declare host: HostService

  @tracked online = true
  /** A new version of the shell waits: the page shows "A new version of Kiln is ready". */
  @tracked updateReady = false
  @tracked ios = false
  @tracked standalone = false
  /** The install offer of Chromium, until the user uses it. */
  @tracked installPrompt: InstallPrompt | null = null

  #started = false
  #shell: Shell | null = null
  #listening = new AbortController()

  /** Starts the PWA once. A test gives its fake browser; in a test, a call with none does nothing. */
  async start(env?: PwaEnv): Promise<void> {
    if (this.#started) return
    const browser = env ?? browserEnv()
    if (browser === null) return
    this.#started = true
    this.online = browser.online
    this.ios = browser.ios
    this.standalone = browser.standalone
    const { signal } = this.#listening
    browser.events.addEventListener('online', () => this.setOnline(true), { signal })
    browser.events.addEventListener('offline', () => this.setOnline(false), { signal })
    browser.events.addEventListener(
      'beforeinstallprompt',
      event => {
        // Kiln shows the offer in its menu, not in a bar of the browser.
        event.preventDefault()
        this.installPrompt = event as InstallPrompt
      },
      { signal },
    )
    if (browser.container === null) return
    try {
      this.#shell = await waitForPromise(
        registerShell(browser.container, {
          onUpdate: () => (this.updateReady = true),
          reload: browser.reload,
          base: config.rootURL,
        }),
      )
    } catch {
      // The browser refused the service worker: the page works, with no offline shell.
    }
  }

  /** Reload in the update prompt: the new version takes over, then the page loads again. */
  reload = (): void => {
    this.#shell?.apply()
  }

  /** The events `online` and `offline`. When the network comes back, Kiln signs in again. */
  setOnline(online: boolean): void {
    this.online = online
    if (online) this.host.networkBack()
  }

  /** True when the account menu shows Install Kiln: the steps on iOS, else the offer. */
  get installable(): boolean {
    return !this.standalone && (this.ios || this.installPrompt !== null)
  }

  /** Shows the install prompt of the browser. A prompt works one time. */
  async install(): Promise<void> {
    const prompt = this.installPrompt
    if (prompt === null) return
    this.installPrompt = null
    await prompt.prompt()
  }

  override willDestroy(): void {
    this.#listening.abort()
    super.willDestroy()
  }
}

/**
 * The browser of this page, or null in a test, in the desktop build (window.kiln) and in the demo
 * of the site (window.kilnDemo): the demo has no service worker and no install prompt.
 */
function browserEnv(): PwaEnv | null {
  if (config.environment === 'test' || 'kiln' in window || 'kilnDemo' in window) return null
  const browser = navigator as Navigator & BrowserTraits
  return {
    // Only the production build has sw.js (app/vite-pwa.mjs).
    container:
      config.environment === 'production' && 'serviceWorker' in navigator
        ? navigator.serviceWorker
        : null,
    events: window,
    online: navigator.onLine,
    ios: isIos(browser),
    standalone: isStandalone(browser, window.matchMedia('(display-mode: standalone)').matches),
    reload: () => window.location.reload(),
  }
}

declare module '@ember/service' {
  interface Registry {
    pwa: PwaService
  }
}
