// Where the desktop app serves the Ember app: a custom scheme, not file:// (Electron security
// checklist, item 18). The scheme is standard and secure, so the page has the origin kiln://app.
// https://github.com/electron/electron/blob/v45.6.1/docs/tutorial/security.md
import { join } from 'node:path'
export const APP_SCHEME = 'kiln'
export const APP_HOST = 'app'
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`
export const APP_URL = `${APP_ORIGIN}/index.html`

/** True for a URL of the app itself. Node gives a custom scheme no origin, so this reads its parts. */
export function isAppUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === `${APP_SCHEME}:` && parsed.host === APP_HOST
  } catch {
    return false
  }
}

/**
 * The folder of the Ember build (FR-1, ADR-0007). `mainDir` is the folder of main.cjs. A
 * packaged app has the build in web/ of its asar archive; else it is app/dist of the repo.
 */
export function appDir(mainDir: string, packaged: boolean): string {
  return packaged ? join(mainDir, '..', 'web') : join(mainDir, '..', '..', 'app', 'dist')
}
