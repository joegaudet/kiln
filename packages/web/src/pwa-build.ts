// The build of the PWA (FR-4, NFR-4, NFR-8): the policy, the manifest and the list of the shell
// files that the service worker caches. app/vite-pwa.mjs uses these at build time. GitHub Pages
// sends no headers that a repo sets, so the policy is a meta tag.
// https://developer.mozilla.org/docs/Web/HTTP/Headers/Content-Security-Policy
// https://developer.mozilla.org/docs/Web/Manifest
import { serverUrl } from './server.ts'

export const GITHUB_API = 'https://api.github.com'

/**
 * The policy of the PWA. Scripts come from the Kiln origin only, and the page connects only to
 * GitHub and the server. Styles allow inline attributes: the components set sizes with them.
 */
export function contentSecurityPolicy(server: string): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    `connect-src ${GITHUB_API} ${new URL(serverUrl(server)).origin}`,
    "img-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ')
}

export interface ManifestIcon {
  src: string
  sizes: string
  type: string
  purpose?: string
}

export interface WebManifest {
  name: string
  short_name: string
  description: string
  start_url: string
  scope: string
  display: 'standalone'
  background_color: string
  theme_color: string
  icons: ManifestIcon[]
}

export const THEME_COLOR = '#ffffff'

export function webManifest(): WebManifest {
  return {
    name: 'Kiln',
    short_name: 'Kiln',
    description: 'Review stacks of GitHub pull requests.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

/** The tags of the PWA for the head of index.html. The policy comes before each script. */
export function pwaHead(server: string): string {
  return [
    `<meta http-equiv="Content-Security-Policy" content="${escape(contentSecurityPolicy(server))}">`,
    '<link rel="manifest" href="/manifest.webmanifest">',
    `<meta name="theme-color" content="${THEME_COLOR}">`,
    '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">',
  ].join('\n')
}

const SHELL = [
  /^index\.html$/,
  /^assets\/[^/]+\.(js|css|woff2?)$/,
  /^manifest\.webmanifest$/,
  /^icons\/[^/]+\.(png|svg)$/,
]

/**
 * The files of the shell, as paths of the site: the page, its assets, the manifest and the
 * icons. Never `/docs/`, the tests or the worker itself (FR-4, NFR-8).
 */
export function shellFiles(builtFiles: string[]): string[] {
  return [...new Set(builtFiles)]
    .filter(file => SHELL.some(pattern => pattern.test(file)))
    .map(file => (file === 'index.html' ? '/' : `/${file}`))
    .sort()
}

/** A version of the shell. The asset names have a hash of their content, so it changes with them. */
export function shellVersion(shell: string[]): string {
  // cyrb53, a 53-bit string hash with no dependency.
  const text = shell.join('\n')
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}
