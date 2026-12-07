#!/usr/bin/env node
// `node scripts/fw8.mjs [--server URL]`: spike FW-8 of the plan. It measures the deployed auth
// worker (DEC-15): GET /health and the code exchange, N times each, and N cold starts. A cold
// start is the first request after an idle time of 15 minutes, so 20 cold starts take 5 hours.
// Run it in the background, or give --cold 0.
//
// The exchange sends a code that GitHub refuses. The worker sends it to GitHub, and GitHub
// answers with an error, so each exchange makes the full trip, and no code of a user is used.
// The script also checks the origin rules of the worker: the PWA, the desktop (kiln://app) and
// an origin that is not on the list.
//
// It writes no token: the worker gets no real code and no real refresh token. The routes and
// their answers are in worker/src/routes.ts.
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

export const HOSTED_SERVER = 'https://kiln-auth.ember-workbench.dev'
const PWA_ORIGIN = 'https://joegaudet.com'
// The PWA, at its place on the site since the site has its own page at /kiln/ (FR-4).
const PWA_URL = 'https://ember-workbench.dev/kiln/app/'
const DESKTOP_ORIGIN = 'kiln://app'
const OTHER_ORIGIN = 'https://fw8.invalid'
/** The plan revisits DEC-15 when a cold start is over 1 second. */
const COLD_LIMIT_MS = 1000

/** The nearest-rank percentile of the times. */
export function percentile(times, p) {
  const sorted = [...times].sort((a, b) => a - b)
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)]
}

const summary = times =>
  times.length === 0
    ? null
    : {
        n: times.length,
        p50: percentile(times, 50),
        p95: percentile(times, 95),
        max: Math.max(...times),
      }

/**
 * Measures the worker at `server`. `fetch`, `sleep` and `now` are the parts that the test fakes.
 * Stops with an error when the worker cannot serve the PWA at all.
 */
export async function measureWorker({
  fetch,
  sleep,
  now,
  log,
  server,
  origin,
  samples,
  cold,
  idleMs,
}) {
  const timed = async (path, init = {}) => {
    const started = now()
    const res = await fetch(`${server}${path}`, init)
    const text = await res.text()
    const ms = Math.round(now() - started)
    let body = null
    try {
      body = JSON.parse(text)
    } catch {
      // The worker always answers JSON. Another answer is a host or a proxy page.
    }
    return { status: res.status, body, ms }
  }
  const health = () => timed('/health', { headers: { origin } })
  const post = (path, from, body) =>
    timed(path, {
      method: 'POST',
      headers: { origin: from, accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })

  const report = {
    server,
    origin,
    health: { version: null, app: null, times: [], summary: null },
    exchange: { error: null, times: [], summary: null },
    desktopRefresh: null,
    otherOrigin: null,
    cold: { idleSeconds: idleMs / 1000, times: [], summary: null },
    findings: [],
  }

  log(`GET /health, ${samples} times`)
  for (let i = 0; i < samples; i++) {
    const { status, body, ms } = await health()
    if (status !== 200)
      throw new Error(
        `The worker answered HTTP ${status} to GET /health: ${body?.error ?? 'no JSON'}`,
      )
    report.health.version = body.kiln
    report.health.app = body.app
    report.health.times.push(ms)
  }
  report.health.summary = summary(report.health.times)

  log(`POST /auth/token with a code that GitHub refuses, ${samples} times`)
  for (let i = 0; i < samples; i++) {
    const { status, body, ms } = await post('/auth/token', origin, {
      code: 'fw8-not-a-code',
      redirectUri: PWA_URL,
    })
    if (status === 403)
      throw new Error(`The worker refused the origin ${origin}. Add it to KILN_ALLOWED_ORIGINS.`)
    if (status !== 400 || typeof body?.error !== 'string')
      throw new Error(`The worker answered HTTP ${status} to a refused code, not 400 with an error`)
    report.exchange.error = body.error
    report.exchange.times.push(ms)
  }
  report.exchange.summary = summary(report.exchange.times)

  // A refresh token that GitHub refuses gives 401 from an allowed origin, and 403 from another.
  const refresh = await post('/auth/refresh', DESKTOP_ORIGIN, { refreshToken: 'fw8-not-a-token' })
  report.desktopRefresh = { status: refresh.status, allowed: refresh.status !== 403 }
  if (!report.desktopRefresh.allowed)
    report.findings.push(
      `The worker refuses the origin ${DESKTOP_ORIGIN}, so the desktop cannot refresh a token. Add it to KILN_ALLOWED_ORIGINS.`,
    )

  const other = await post('/auth/token', OTHER_ORIGIN, {
    code: 'fw8-not-a-code',
    redirectUri: PWA_URL,
  })
  report.otherOrigin = { status: other.status }
  if (other.status !== 403)
    report.findings.push(
      `The worker answered POST /auth/token from ${OTHER_ORIGIN} with HTTP ${other.status}, not 403.`,
    )

  for (let i = 0; i < cold; i++) {
    log(`Cold start ${i + 1} of ${cold}: the script waits ${idleMs / 60_000} min first`)
    await sleep(idleMs)
    const { status, ms } = await health()
    if (status !== 200) throw new Error(`The worker answered HTTP ${status} to GET /health`)
    report.cold.times.push(ms)
    log(`Cold start ${i + 1} of ${cold}: ${ms} ms`)
  }
  report.cold.summary = summary(report.cold.times)
  if (report.cold.summary !== null && report.cold.summary.p95 > COLD_LIMIT_MS)
    report.findings.push(
      `The cold start is over 1 s (p95 ${report.cold.summary.p95} ms). Revisit DEC-15: the plan sets this limit.`,
    )
  return report
}

const whole = (name, value) => {
  if (!/^\d+$/.test(value)) throw new Error(`--${name} must be a whole number, not ${value}`)
  return Number(value)
}

export function readArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      server: { type: 'string', default: HOSTED_SERVER },
      origin: { type: 'string', default: PWA_ORIGIN },
      samples: { type: 'string', default: '20' },
      cold: { type: 'string', default: '20' },
      idle: { type: 'string', default: '900' },
      out: { type: 'string' },
    },
  })
  return {
    server: values.server.replace(/\/+$/, ''),
    origin: values.origin,
    samples: whole('samples', values.samples),
    cold: whole('cold', values.cold),
    idleMs: whole('idle', values.idle) * 1000,
    out: values.out ?? null,
  }
}

const line = (name, s) =>
  s === null
    ? `${name}: not measured`
    : `${name}: p50 ${s.p50} ms, p95 ${s.p95} ms, max ${s.max} ms (n ${s.n})`

async function main() {
  const args = readArgs(process.argv.slice(2))
  const report = await measureWorker({
    ...args,
    fetch: globalThis.fetch,
    sleep: ms => new Promise(done => setTimeout(done, ms)),
    now: () => performance.now(),
    log: text => console.error(text),
  })
  report.ran = new Date().toISOString()
  console.log(
    `Worker ${report.server}: API ${report.health.version}, app ${report.health.app?.slug}`,
  )
  console.log(line('GET /health', report.health.summary))
  console.log(line('Code exchange', report.exchange.summary))
  console.log(line('Cold start', report.cold.summary))
  console.log(`Refresh from ${DESKTOP_ORIGIN}: HTTP ${report.desktopRefresh.status}`)
  console.log(`Exchange from ${OTHER_ORIGIN}: HTTP ${report.otherOrigin.status}`)
  for (const finding of report.findings) console.log(`Finding: ${finding}`)
  if (args.out !== null) writeFileSync(args.out, `${JSON.stringify(report, null, 2)}\n`)
  console.log(
    'Check by hand: the secrets in the settings of the Vercel project, the log lines of this run (route, status and time only), and the limits of the free tier against 10,000 requests in a month.',
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
