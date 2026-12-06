import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { GUIDE_BASE, checkGuide } from './check-guide.mjs'

const config = rootURL =>
  `<meta name="docs-app/config/environment" content="${encodeURIComponent(JSON.stringify({ rootURL }))}">`

const page = (rootURL = '/kiln/guide/', paths = ['/kiln/guide/assets/app-1.js']) =>
  `<!doctype html><html><head>${config(rootURL)}<link rel="icon" href="/kiln/guide/logo.svg">${paths
    .map(path => `<script type="module" src="${path}"></script>`)
    .join('')}</head><body></body></html>`

/** The problems of a built guide in a new folder. Each key of `files` is a path. */
function problemsOf(overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'kiln-guide-'))
  const files = {
    'index.html': page(),
    'assets/app-1.js': 'console.log(1)',
    'logo.svg': '<svg/>',
    ...overrides,
  }
  try {
    for (const [path, text] of Object.entries(files)) {
      if (text === null) continue
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), text)
    }
    return checkGuide(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('the guide is for /kiln/guide/', () => {
  assert.equal(GUIDE_BASE, '/kiln/guide/')
})

test('a good build has no problem', () => {
  assert.deepEqual(problemsOf(), [])
})

test('the build must have its page', () => {
  assert.deepEqual(problemsOf({ 'index.html': null }), ['no index.html'])
})

test('the rootURL of the guide is /kiln/guide/', () => {
  assert.deepEqual(problemsOf({ 'index.html': page('/') }), [
    'index.html: the rootURL is /, not /kiln/guide/',
  ])
})

test('each path of the page is under /kiln/guide/', () => {
  assert.deepEqual(problemsOf({ 'index.html': page(undefined, ['/assets/app-1.js']) }), [
    'index.html: /assets/app-1.js is not under /kiln/guide/',
  ])
})

test('each path of the page is a file of the build', () => {
  assert.deepEqual(problemsOf({ 'assets/app-1.js': null }), [
    'index.html: /kiln/guide/assets/app-1.js is not in the build',
  ])
})

test('a link to another site is not a path of the guide', () => {
  const html = page().replace(
    '</head>',
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"></head>',
  )
  assert.deepEqual(problemsOf({ 'index.html': html }), [])
})
