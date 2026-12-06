// kiln://app: the files of the Ember app, from its build folder only (Electron security
// checklist, item 18). The handler of the protocol in electron/main.ts reads the file that
// appFile gives, and answers 404 for null.
// https://github.com/electron/electron/blob/v45.6.1/docs/api/protocol.md
import { extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { APP_HOST, APP_SCHEME } from './app.ts'

/**
 * The file of the build for a URL of kiln://app, or null for a URL outside the build. The
 * check runs on the decoded path, so an encoded `..` cannot leave the folder.
 */
export function appFile(url: string, root: string): string | null {
  let parsed: URL
  let path: string
  try {
    parsed = new URL(url)
    path = decodeURIComponent(parsed.pathname)
  } catch {
    return null
  }
  if (parsed.protocol !== `${APP_SCHEME}:` || parsed.host !== APP_HOST) return null
  const file = resolve(root, `.${path === '/' ? '/index.html' : path}`)
  const inside = relative(root, file)
  if (inside === '' || inside.startsWith(`..${sep}`) || inside === '..' || isAbsolute(inside))
    return null
  return file
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

export function contentType(file: string): string {
  return TYPES[extname(file)] ?? 'application/octet-stream'
}

/**
 * The policy of the desktop page (NFR-1). The page connects to nothing: each GitHub call goes
 * through the main process. The meta policy of the PWA build is in the same index.html, and the
 * browser applies both.
 */
export const DESKTOP_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "connect-src 'none'",
  "img-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')
