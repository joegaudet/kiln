import type Owner from '@ember/owner'
import { FakeShellContainer } from '@kiln/web'
import type PwaService from 'kiln/services/pwa'

export interface FakePwaOptions {
  /** `navigator.onLine` when the page opens. */
  online?: boolean
  ios?: boolean
  /** The page opens from the home screen. */
  standalone?: boolean
}

/** The install offer of Chromium, with a count of its prompts. */
export type InstallOffer = Event & { prompts: number; prompt(): Promise<void> }

/**
 * The browser of the PWA with no browser: the window events, the service worker container and
 * the reload of the page are fakes.
 */
export function fakePwa({ online = true, ios = false, standalone = false }: FakePwaOptions = {}) {
  const events = new EventTarget()
  const container = new FakeShellContainer()
  const pwa = {
    container,
    reloads: 0,
    env: {
      container,
      events,
      online,
      ios,
      standalone,
      reload: () => void pwa.reloads++,
    },
    goOffline: () => void events.dispatchEvent(new Event('offline')),
    goOnline: () => void events.dispatchEvent(new Event('online')),
    /** Chromium offers to install the app: the event `beforeinstallprompt`. */
    offerInstall(): InstallOffer {
      const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompts: 0,
        prompt: async () => void offer.prompts++,
      })
      events.dispatchEvent(offer)
      return offer
    },
  }
  return pwa
}

export type FakePwa = ReturnType<typeof fakePwa>

/** Starts the PWA side of the page on this fake browser, before `visit`. */
export async function startPwa(owner: Owner, pwa: FakePwa): Promise<void> {
  await (owner.lookup('service:pwa') as PwaService).start(pwa.env)
}
