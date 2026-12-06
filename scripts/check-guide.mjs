#!/usr/bin/env node
// `node scripts/check-guide.mjs docs-app/dist`: checks the guide that `pnpm build` made. The
// guide is served at /kiln/guide/, next to the PWA at /kiln/ (pages.yml). So the rootURL of the
// guide is /kiln/guide/, and each path that the page loads is a file of the build under
// /kiln/guide/. A path out of /kiln/guide/ would load a file of the PWA, or no file.
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The path of the guide on GitHub Pages. */
export const GUIDE_BASE = '/kiln/guide/'

/** The rootURL in the config meta tag of the page, or undefined with no tag. */
const rootUrlOf = html => {
  const content = /<meta name="docs-app\/config\/environment" content="([^"]*)"/i.exec(html)?.[1]
  return content === undefined ? undefined : JSON.parse(decodeURIComponent(content)).rootURL
}

/** The paths of the site that the script and link tags of the page load. */
const pathsOf = html =>
  [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]*)"/gi)]
    .map(([, url]) => url)
    .filter(url => url.startsWith('/') && !url.startsWith('//'))

/** The problems of the built guide in `dir`, one line each. Empty when the guide is good. */
export function checkGuide(dir, base = GUIDE_BASE) {
  if (!existsSync(join(dir, 'index.html'))) return ['no index.html']
  const html = readFileSync(join(dir, 'index.html'), 'utf8')
  const problems = []
  const rootURL = rootUrlOf(html)
  if (rootURL !== base) problems.push(`index.html: the rootURL is ${rootURL}, not ${base}`)
  for (const path of pathsOf(html)) {
    if (!path.startsWith(base)) problems.push(`index.html: ${path} is not under ${base}`)
    else if (!existsSync(join(dir, path.slice(base.length).split(/[?#]/)[0])))
      problems.push(`index.html: ${path} is not in the build`)
  }
  return problems
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? 'docs-app/dist'
  const problems = checkGuide(dir)
  for (const problem of problems) console.error(`check-guide: ${problem}`)
  if (problems.length === 0) console.log(`check-guide: ${dir} is good for ${GUIDE_BASE}`)
  process.exit(problems.length === 0 ? 0 : 1)
}
