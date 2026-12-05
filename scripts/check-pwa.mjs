#!/usr/bin/env node
// `node scripts/check-pwa.mjs app/dist`: checks the PWA that `pnpm build` made (FR-4, NFR-4,
// NFR-8). The page has the policy: scripts of 'self' only, and connect-src with GitHub and the
// server only. The page has no inline script, which the policy would block. The manifest, its
// icons and the service worker are there, and the shell lists only files of the build, never
// /docs/ and never another origin. No script has the code of FakeHost: the stories and their data
// stay out of the app.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const HOSTED_SERVER = 'https://kiln-auth.ember-workbench.dev'
const GITHUB_API = 'https://api.github.com'

const policyOf = html =>
  /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/i
    .exec(html)?.[1]
    .replace(/&#39;|&apos;/g, "'")

const directives = policy =>
  new Map(
    policy
      .split(';')
      .map(part => part.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...values]) => [name, values.join(' ')]),
  )

/** The problems of the PWA in `dir`, one line each. No problem: an empty list. */
export function checkPwa(dir, server = HOSTED_SERVER) {
  const problems = []
  const read = path => readFileSync(join(dir, path), 'utf8')
  const html = read('index.html')

  const policy = policyOf(html)
  if (policy === undefined) problems.push('index.html: no Content-Security-Policy meta tag')
  else {
    const rules = directives(policy)
    const want = {
      'script-src': "'self'",
      'connect-src': `${GITHUB_API} ${new URL(server).origin}`,
    }
    for (const [name, value] of Object.entries(want)) {
      const got = rules.get(name) ?? '(none)'
      if (got !== value) problems.push(`index.html: ${name} is ${got}, not ${value}`)
    }
  }
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))
    if (!/\bsrc=/.test(attrs) && body.trim() !== '')
      problems.push('index.html: an inline script, which the policy blocks')

  if (!existsSync(join(dir, 'manifest.webmanifest'))) problems.push('no manifest.webmanifest')
  else
    for (const icon of JSON.parse(read('manifest.webmanifest')).icons ?? [])
      if (!existsSync(join(dir, icon.src)))
        problems.push(`manifest.webmanifest: no file ${icon.src.replace(/^\//, '')}`)
  if (!existsSync(join(dir, 'sw.js'))) problems.push('no sw.js')

  const { shell = [] } = JSON.parse(read('kiln-shell.json'))
  for (const url of shell) {
    if (!url.startsWith('/')) problems.push(`kiln-shell.json: ${url} is not a path of the site`)
    else if (url.startsWith('/docs/')) problems.push(`kiln-shell.json: ${url} is under /docs/`)
    else if (!existsSync(join(dir, url === '/' ? 'index.html' : url)))
      problems.push(`kiln-shell.json: ${url} is not in the build`)
  }

  const scripts = readdirSync(dir, { recursive: true }).filter(path => String(path).endsWith('.js'))
  for (const path of scripts.map(String).sort())
    if (read(path).includes('FakeHost: no answer for'))
      problems.push(`${path}: the code of FakeHost, which only the tests and the stories use`)
  return problems
}

function main() {
  const dir = resolve(process.argv[2] ?? 'app/dist')
  const problems = checkPwa(dir, process.env.KILN_SERVER ?? HOSTED_SERVER)
  if (problems.length === 0) {
    console.log(`${dir}: ok`)
    return
  }
  console.error(`${dir}: ${problems.length} problems`)
  for (const problem of problems) console.error(`  ${problem}`)
  process.exit(1)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
