// The window of the desktop app and its guards (NFR-1), from the security checklist of Electron:
// context isolation, the sandbox, no Node.js in the page (items 2 to 4), no navigation out of
// the app (item 13), no new window (item 14), and shell.openExternal only for github.com (item 15).
// https://github.com/electron/electron/blob/v45.6.1/docs/tutorial/security.md
import { isAppUrl } from './app.ts'

/** The height of the Joinery TitleBar (the `unified` variant, 3.25rem). */
export const TITLE_BAR_HEIGHT = 52

/** The options of the BrowserWindow. `platform` is `process.platform`. */
export function windowOptions(preload: string, platform: string) {
  return {
    width: 1280,
    height: 820,
    minWidth: 360,
    minHeight: 480,
    title: 'Kiln',
    backgroundColor: '#ffffff',
    // The page draws the bar with the Joinery TitleBar. macOS keeps its traffic lights, and
    // Windows and Linux get the controls of the system over the end of the bar.
    titleBarStyle: 'hidden' as const,
    ...(platform === 'darwin'
      ? {}
      : {
          titleBarOverlay: { color: '#ffffff', symbolColor: '#0a0a0a', height: TITLE_BAR_HEIGHT },
        }),
    webPreferences: {
      preload,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
      spellcheck: false,
    },
  }
}

/** The page moves only inside the app: a change of the hash is not a navigation. */
export function allowNavigation(url: string): boolean {
  return isAppUrl(url)
}

/**
 * The URL to open in the browser of the system, or null. Only https links to github.com: the
 * pull requests, the install page of the app and the settings page where a user revokes it.
 */
export function externalUrl(url: string): string | null {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && parsed.hostname === 'github.com' ? parsed.href : null
  } catch {
    return null
  }
}

/**
 * The permissions that the app gets: only the write to the clipboard (the Copy button of the
 * sign-in), and only for the app. Each other request is refused.
 * https://github.com/electron/electron/blob/v45.6.1/docs/api/session.md#sessetpermissionrequesthandlerhandler
 */
export function allowPermission(permission: string, requestingUrl: string): boolean {
  return permission === 'clipboard-sanitized-write' && isAppUrl(requestingUrl)
}
