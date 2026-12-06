// The page side of the service worker (FR-4). A new version of the shell installs and waits.
// The page shows "A new version of Kiln is ready" with Reload, and Reload asks the waiting
// version to take over, then loads the page again from the new shell.
// https://developer.mozilla.org/docs/Web/API/ServiceWorkerContainer
import { SKIP_WAITING } from './service-worker.ts'

interface ShellWorker extends EventTarget {
  state: string
  postMessage(message: unknown): void
}

interface ShellRegistration extends EventTarget {
  installing: ShellWorker | null
  waiting: ShellWorker | null
}

/** The part of `navigator.serviceWorker` that the page uses. */
export interface ShellContainer extends EventTarget {
  controller: unknown
  register(url: string, options: { scope: string }): Promise<ShellRegistration>
}

export interface Shell {
  /** Asks the waiting version to take over. The page reloads when it does. */
  apply(): void
}

/**
 * Registers the worker of the shell. `base` is the path of the app (the `rootURL` of the
 * config): the worker is `sw.js` under it, and controls only the pages under it.
 */
export async function registerShell(
  container: ShellContainer,
  { onUpdate, reload, base = '/' }: { onUpdate: () => void; reload: () => void; base?: string },
): Promise<Shell> {
  const registration = await container.register(`${base}sw.js`, { scope: base })
  // With no controller, this is the first install: the page already has the newest shell.
  const waits = () => {
    if (registration.waiting !== null && container.controller) onUpdate()
  }
  waits()
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') waits()
    })
  })
  let asked = false
  container.addEventListener('controllerchange', () => {
    if (!asked) return
    asked = false
    reload()
  })
  return {
    apply: () => {
      const worker = registration.waiting
      if (worker === null) return
      asked = true
      worker.postMessage(SKIP_WAITING)
    },
  }
}

/** The part of `navigator` that tells the traits of the browser. */
export interface BrowserTraits {
  userAgent: string
  platform?: string
  maxTouchPoints?: number
  /** Safari only: true when the page opens from the home screen. */
  standalone?: boolean
}

/**
 * Safari on iOS and iPadOS has no install prompt, so Kiln shows the steps (FR-4). An iPad says
 * that it is a Mac, so a Mac with a touch screen is an iPad.
 */
export function isIos(browser: BrowserTraits): boolean {
  if (/iPhone|iPad|iPod/.test(browser.userAgent)) return true
  return browser.platform === 'MacIntel' && (browser.maxTouchPoints ?? 0) > 1
}

/**
 * True when the PWA opens from the home screen: `display-mode: standalone`, or `standalone` in
 * Safari. The installed app needs no Install item.
 * https://developer.mozilla.org/docs/Web/CSS/@media/display-mode
 */
export function isStandalone(browser: BrowserTraits, displayStandalone: boolean): boolean {
  return displayStandalone || browser.standalone === true
}

/**
 * The `beforeinstallprompt` event of Chromium. Kiln keeps it, and the Install item shows the
 * prompt of the browser. A prompt works one time.
 * https://developer.mozilla.org/docs/Web/API/Window/beforeinstallprompt_event
 */
export interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}
