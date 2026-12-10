import { test } from 'node:test'
import assert from 'node:assert/strict'
import { measureWorker, percentile, readArgs } from './fw8.mjs'

const SERVER = 'https://kiln-auth.ember-workbench.dev'
const ORIGIN = 'https://joegaudet.com'

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/**
 * A fake worker, as worker/src/routes.ts answers. Each request takes `ms` of the fake clock: a
 * request after a wait of `idleMs` or more takes `coldMs`.
 */
function fakeWorker(options = {}) {
  const allowed = options.allowed ?? [ORIGIN, 'kiln://app']
  const clock = { now: 0, lastCall: -Infinity }
  const requests = []
  const fetch = async (input, init = {}) => {
    const url = new URL(String(input))
    const origin = new Headers(init.headers).get('origin')
    const method = init.method ?? 'GET'
    requests.push({ method, path: url.pathname, origin, body: init.body ?? null })
    const idle = clock.now - clock.lastCall
    clock.now += idle >= (options.idleMs ?? 60_000) ? (options.coldMs ?? 700) : (options.ms ?? 80)
    clock.lastCall = clock.now
    if (url.pathname === '/health') {
      if (options.health) return options.health()
      return json({ kiln: '1.0.0', app: { slug: 'kiln-dev', clientId: 'Iv23liDev' } })
    }
    if (url.pathname === '/auth/token' || url.pathname === '/auth/refresh') {
      if (!allowed.includes(origin))
        return json({ error: 'This origin may not call the worker' }, 403)
      return url.pathname === '/auth/token'
        ? json({ error: 'bad_verification_code' }, 400)
        : json({ error: 'bad_refresh_token' }, 401)
    }
    return json({ error: 'No such route' }, 404)
  }
  const sleep = async ms => {
    clock.now += ms
  }
  return { fetch, sleep, now: () => clock.now, requests, clock }
}

const run = (worker, options = {}) =>
  measureWorker({
    fetch: worker.fetch,
    sleep: worker.sleep,
    now: worker.now,
    log: () => {},
    server: SERVER,
    origin: ORIGIN,
    samples: 3,
    cold: 2,
    idleMs: 900_000,
    ...options,
  })

test('measures GET /health and the code exchange, each N times (FW-8)', async () => {
  const worker = fakeWorker()

  const report = await run(worker)

  assert.deepEqual(report.health.app, { slug: 'kiln-dev', clientId: 'Iv23liDev' })
  assert.equal(report.health.version, '1.0.0')
  assert.equal(report.health.times.length, 3)
  assert.equal(report.exchange.times.length, 3)
  assert.deepEqual(report.exchange.times, [80, 80, 80])
  assert.equal(report.exchange.error, 'bad_verification_code')
  const exchanges = worker.requests.filter(r => r.path === '/auth/token' && r.origin === ORIGIN)
  assert.equal(exchanges.length, 3)
  assert.deepEqual(JSON.parse(exchanges[0].body), {
    code: 'fw8-not-a-code',
    redirectUri: 'https://ember-workbench.dev/kiln/app/',
  })
})

test('measures each cold start after the idle time', async () => {
  const worker = fakeWorker({ idleMs: 600_000, coldMs: 1400 })

  const report = await run(worker)

  assert.equal(report.cold.idleSeconds, 900)
  assert.deepEqual(report.cold.times, [1400, 1400])
  assert.deepEqual(report.cold.summary, { n: 2, p50: 1400, p95: 1400, max: 1400 })
  assert.ok(
    report.findings.includes(
      'The cold start is over 1 s (p95 1400 ms). Revisit DEC-15: the plan sets this limit.',
    ),
  )
})

test('has no finding when the cold start is under 1 s and each origin rule holds', async () => {
  const report = await run(fakeWorker({ idleMs: 600_000, coldMs: 700 }))

  assert.deepEqual(report.findings, [])
  assert.deepEqual(report.desktopRefresh, { status: 401, allowed: true })
  assert.deepEqual(report.otherOrigin, { status: 403 })
})

test('reports a worker that does not allow the origin of the desktop', async () => {
  const report = await run(fakeWorker({ allowed: [ORIGIN] }))

  assert.deepEqual(report.desktopRefresh, { status: 403, allowed: false })
  assert.ok(
    report.findings.includes(
      'The worker refuses the origin kiln://app, so the desktop cannot refresh a token. Add it to KILN_ALLOWED_ORIGINS.',
    ),
  )
})

test('reports a worker that answers an origin that is not on its list', async () => {
  const report = await run(fakeWorker({ allowed: [ORIGIN, 'kiln://app', 'https://fw8.invalid'] }))

  assert.ok(
    report.findings.includes(
      'The worker answered POST /auth/token from https://fw8.invalid with HTTP 400, not 403.',
    ),
  )
})

test('stops when the worker refuses the origin of the PWA', async () => {
  await assert.rejects(
    run(fakeWorker({ allowed: ['kiln://app'] })),
    /The worker refused the origin https:\/\/joegaudet.com. Add it to KILN_ALLOWED_ORIGINS./,
  )
})

test('stops when GET /health fails, with the error of the worker', async () => {
  const worker = fakeWorker({
    health: () => json({ error: 'GitHub refused the key of the app (HTTP 401)' }, 502),
  })

  await assert.rejects(
    run(worker),
    /The worker answered HTTP 502 to GET \/health: GitHub refused the key of the app \(HTTP 401\)/,
  )
})

test('skips the cold starts with --cold 0', async () => {
  const worker = fakeWorker()

  const report = await run(worker, { cold: 0 })

  assert.deepEqual(report.cold.times, [])
  assert.equal(report.cold.summary, null)
})

test('the percentile is the nearest rank', () => {
  assert.equal(percentile([5, 1, 4, 2, 3], 50), 3)
  assert.equal(percentile([5, 1, 4, 2, 3], 95), 5)
  assert.equal(percentile([7], 95), 7)
})

test('reads the arguments, with the hosted worker and 20 of each by default', () => {
  assert.deepEqual(readArgs([]), {
    server: SERVER,
    origin: ORIGIN,
    samples: 20,
    cold: 20,
    idleMs: 900_000,
    out: null,
  })
  assert.deepEqual(
    readArgs([
      '--server',
      'https://kiln-auth.example.dev/',
      '--samples',
      '5',
      '--cold',
      '0',
      '--idle',
      '60',
      '--out',
      'fw8.json',
    ]),
    {
      server: 'https://kiln-auth.example.dev',
      origin: ORIGIN,
      samples: 5,
      cold: 0,
      idleMs: 60_000,
      out: 'fw8.json',
    },
  )
  assert.throws(() => readArgs(['--samples', 'many']), /--samples must be a whole number/)
})
