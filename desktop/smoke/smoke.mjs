// The smoke test of the desktop app (FR-2, NFR-1): it starts the real Electron build with a fake
// gh on PATH and checks the guards of the main process. No call goes to GitHub: the fake gh has no
// account at the start, and the test never opens a list.
//
//   pnpm build && pnpm smoke:desktop
//
// On Linux it needs a display: run it under xvfb-run. As root (a container), Chromium needs
// --no-sandbox: set KILN_SMOKE_NO_SANDBOX=1. Playwright drives the browser of Electron.
// https://playwright.dev/docs/api/class-electron
import { mkdtemp, writeFile, chmod, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { _electron: electron } = require('playwright-core')
const executablePath = require('electron') // the path of the binary; it downloads on first use

const here = dirname(fileURLToPath(import.meta.url))
const main = join(here, '..', 'dist', 'main.cjs')

const results = []
function check(name, pass, detail = '') {
  results.push({ name, pass })
  console.log(`${pass ? 'ok' : 'not ok'} - ${name}${pass || detail === '' ? '' : `: ${detail}`}`)
}

// A fake gh: `gh auth status` prints the file $KILN_FAKE_GH_STATUS, `gh auth token` a fake token.
const fake = await mkdtemp(join(tmpdir(), 'kiln-smoke-'))
const status = join(fake, 'status.json')
await writeFile(status, JSON.stringify({ hosts: { 'github.com': [] } }))
await writeFile(
  join(fake, 'gh'),
  `#!/bin/sh\ncase "$1 $2" in\n  "auth status") cat "$KILN_FAKE_GH_STATUS" ;;\n  "auth token") echo gho_smoke ;;\n  *) exit 1 ;;\nesac\n`,
)
await chmod(join(fake, 'gh'), 0o755)

const app = await electron.launch({
  executablePath,
  args: [...(process.env.KILN_SMOKE_NO_SANDBOX === '1' ? ['--no-sandbox'] : []), main],
  env: {
    ...process.env,
    PATH: [fake, process.env.PATH].join(delimiter),
    KILN_FAKE_GH_STATUS: status,
  },
})
const logs = []
app.process().stdout?.on('data', data => logs.push(String(data)))
app.process().stderr?.on('data', data => logs.push(String(data)))

try {
  const page = await app.firstWindow()
  await page.waitForSelector('[data-test-kiln-gh-sign-in]', { timeout: 20_000 })

  const prefs = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences(),
  )
  check(
    'the window has context isolation, the sandbox and web security, and no Node.js',
    prefs.contextIsolation === true &&
      prefs.sandbox === true &&
      prefs.nodeIntegration === false &&
      prefs.webSecurity === true,
    JSON.stringify(prefs),
  )
  check(
    'the page is the app at kiln://app',
    page.url().startsWith('kiln://app/index.html'),
    page.url(),
  )

  const globals = await page.evaluate(() => ({
    require: typeof globalThis.require,
    process: typeof globalThis.process,
    module: typeof globalThis.module,
    kiln: Object.keys(globalThis.kiln ?? {}).sort(),
  }))
  check(
    'the page has no require, process or module, and kiln has only invoke and platform',
    globals.require === 'undefined' &&
      globals.process === 'undefined' &&
      globals.module === 'undefined' &&
      globals.kiln.join() === 'invoke,platform',
    JSON.stringify(globals),
  )

  const policy = await app.evaluate(async ({ net }) => {
    const answer = await net.fetch('kiln://app/index.html')
    return answer.headers.get('content-security-policy')
  })
  check(
    'the app files come with the policy of the desktop (connect-src none)',
    typeof policy === 'string' && policy.includes("connect-src 'none'"),
    String(policy),
  )

  check(
    'with no gh account, the page shows the gh sign-in',
    (await page.textContent('[data-test-kiln-gh-sign-in-title]'))?.trim() ===
      'Sign in to GitHub with gh',
  )

  await page.getByRole('button', { name: 'Copy the command' }).click()
  await page.getByText('Kiln copied the command.').waitFor()
  const copied = await app.evaluate(({ clipboard }) => clipboard.readText())
  check('Copy puts gh auth login on the clipboard', copied === 'gh auth login', copied)

  const refused = await page.evaluate(() => globalThis.kiln.invoke('shell:open', { url: 'x' }))
  check('the main process refuses a channel that is not in the allowlist', refused === null)

  const stranger = await page.evaluate(() =>
    globalThis.kiln.invoke('github:graphql', {
      query: 'query KilnList { viewer { login } }',
      variables: {},
      account: 'nobody',
    }),
  )
  check(
    'the main process gets no token for an account that gh does not list',
    stranger?.ok === false && stranger.error.message === 'gh has no account nobody',
    JSON.stringify(stranger),
  )

  await writeFile(
    status,
    JSON.stringify({ hosts: { 'github.com': [{ login: 'smoke-user', active: true }] } }),
  )
  const listed = await page.evaluate(() => globalThis.kiln.invoke('accounts:list', {}))
  check(
    'the main process lists the accounts of gh',
    listed?.ok === true && listed.value[0]?.login === 'smoke-user',
    JSON.stringify(listed),
  )

  await page.evaluate(() => {
    globalThis.open('kiln://other/index.html')
    globalThis.location.href = 'kiln://other/index.html'
  })
  await page.waitForTimeout(500)
  const windows = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)
  check(
    'the page opens no window, and does not leave the app',
    windows === 1 && page.url().startsWith('kiln://app/'),
    `${windows} windows, ${page.url()}`,
  )

  if (process.env.KILN_SMOKE_SHOT) await page.screenshot({ path: process.env.KILN_SMOKE_SHOT })
} catch (error) {
  check('the smoke test ran to the end', false, error instanceof Error ? error.message : error)
} finally {
  await app.close()
  await rm(fake, { recursive: true, force: true })
}

check(
  'the main process logged the refused channel',
  logs.join('').includes('Kiln refused the IPC channel shell:open'),
)

const failed = results.filter(result => !result.pass).length
console.log(`# ${results.length - failed} of ${results.length} checks pass`)
process.exit(failed === 0 ? 0 : 1)
