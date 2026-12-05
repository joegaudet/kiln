import { createVerify } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { handle } from '../src/routes.ts'
import { deps, ENV, json, KEY, ORIGIN, post, PUBLIC, SECRET } from './support.ts'

const TOKENS = {
  access_token: 'ghu_16C7e42F292c6912E7710c838347Ae178B4a',
  expires_in: 28800,
  refresh_token: 'ghr_1B4a2e77838347a7E420ce178F2E7c6912E169246c34E1ccbF66C46812d16D5B1A9Dc86A1498',
  refresh_token_expires_in: 15811200,
  scope: '',
  token_type: 'bearer',
}

describe('POST /auth/token (FR-3)', () => {
  it('exchanges the code at GitHub with the client secret, and gives the tokens', async () => {
    const { deps: d, sent } = deps([json(TOKENS)])
    const res = await handle(post('/auth/token', { code: '6f1c2a', redirectUri: `${ORIGIN}/` }), d)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      accessToken: TOKENS.access_token,
      expiresIn: 28800,
      refreshToken: TOKENS.refresh_token,
      refreshTokenExpiresIn: 15811200,
    })
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN)
    expect(res.headers.get('vary')).toBe('Origin')
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(sent).toHaveLength(1)
    expect(sent[0]!.url).toBe('https://github.com/login/oauth/access_token')
    expect(sent[0]!.method).toBe('POST')
    expect(sent[0]!.headers['accept']).toBe('application/json')
    expect(JSON.parse(sent[0]!.body!)).toEqual({
      client_id: ENV.KILN_CLIENT_ID,
      client_secret: SECRET,
      code: '6f1c2a',
      redirect_uri: `${ORIGIN}/`,
    })
  })

  it('gives 400 when GitHub refuses the code, which GitHub answers with 200 and an error', async () => {
    const { deps: d } = deps([
      json({
        error: 'bad_verification_code',
        error_description: 'The code passed is incorrect or expired.',
      }),
    ])
    const res = await handle(post('/auth/token', { code: 'old', redirectUri: ORIGIN }), d)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'bad_verification_code' })
  })

  it('gives 400 and calls nobody for a body with no code', async () => {
    const { deps: d, sent } = deps([])
    const res = await handle(post('/auth/token', { redirectUri: ORIGIN }), d)
    expect(res.status).toBe(400)
    expect(sent).toHaveLength(0)
  })

  it('refuses an origin that is not in its config, with no CORS header (NFR-3)', async () => {
    const { deps: d, sent } = deps([])
    const res = await handle(
      post('/auth/token', { code: 'x', redirectUri: ORIGIN }, 'https://evil.example'),
      d,
    )
    expect(res.status).toBe(403)
    expect(res.headers.get('access-control-allow-origin')).toBeNull()
    expect(sent).toHaveLength(0)
  })

  it('refuses a request with no origin', async () => {
    const { deps: d } = deps([])
    const res = await handle(post('/auth/token', { code: 'x', redirectUri: ORIGIN }, null), d)
    expect(res.status).toBe(403)
  })

  it('gives 502 when GitHub does not answer', async () => {
    const { deps: d } = deps([new TypeError('fetch failed')])
    const res = await handle(post('/auth/token', { code: 'x', redirectUri: ORIGIN }), d)
    expect(res.status).toBe(502)
  })
})

describe('the CORS preflight', () => {
  const preflight = (origin: string) =>
    new Request('https://kiln-auth.ember-workbench.dev/auth/token', {
      method: 'OPTIONS',
      headers: { origin, 'access-control-request-method': 'POST' },
    })

  it('allows POST with a JSON body from an origin of the config', async () => {
    const res = await handle(preflight(ORIGIN), deps([]).deps)
    expect(res.status).toBe(204)
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN)
    expect(res.headers.get('access-control-allow-methods')).toBe('POST')
    expect(res.headers.get('access-control-allow-headers')).toBe('content-type')
  })

  it('allows a second origin of the list', async () => {
    const res = await handle(preflight('http://localhost:4200'), deps([]).deps)
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:4200')
  })

  it('refuses another origin', async () => {
    const res = await handle(preflight('https://evil.example'), deps([]).deps)
    expect(res.status).toBe(403)
    expect(res.headers.get('access-control-allow-origin')).toBeNull()
  })
})

describe('POST /auth/refresh (FR-3)', () => {
  it('gets a new user token and a new refresh token', async () => {
    const { deps: d, sent } = deps([json(TOKENS)])
    const res = await handle(post('/auth/refresh', { refreshToken: 'ghr_old' }), d)
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({
      accessToken: TOKENS.access_token,
      refreshToken: TOKENS.refresh_token,
    })
    expect(JSON.parse(sent[0]!.body!)).toEqual({
      client_id: ENV.KILN_CLIENT_ID,
      client_secret: SECRET,
      grant_type: 'refresh_token',
      refresh_token: 'ghr_old',
    })
  })

  it('refreshes for the desktop app, whose main process sends the origin kiln://app (DEC-25)', async () => {
    const env = { ...ENV, KILN_ALLOWED_ORIGINS: `${ORIGIN}, kiln://app` }
    const { deps: d } = deps([json(TOKENS)], env)
    const res = await handle(post('/auth/refresh', { refreshToken: 'ghr_old' }, 'kiln://app'), d)
    expect(res.status).toBe(200)

    const refused = await handle(
      post('/auth/refresh', { refreshToken: 'ghr_old' }, 'kiln://app'),
      deps([json(TOKENS)]).deps,
    )
    expect(refused.status).toBe(403)
  })

  it('gives 401 when GitHub refuses the refresh token, so the PWA signs out', async () => {
    const { deps: d } = deps([json({ error: 'bad_refresh_token' })])
    const res = await handle(post('/auth/refresh', { refreshToken: 'ghr_old' }), d)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'bad_refresh_token' })
  })
})

describe('GET /health (FR-29)', () => {
  it('names the API version, and the slug and client ID of the app, with no secret', async () => {
    const { deps: d, sent } = deps([
      json({ id: 123456, slug: 'kiln', client_id: 'Iv23liKilnTest', name: 'Kiln' }),
    ])
    const res = await handle(
      new Request('https://kiln-auth.ember-workbench.dev/health', { headers: { origin: ORIGIN } }),
      d,
    )
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      kiln: '1.0.0',
      app: { slug: 'kiln', clientId: 'Iv23liKilnTest' },
    })
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN)
    expect(sent[0]!.url).toBe('https://api.github.com/app')
    expect(sent[0]!.headers['accept']).toBe('application/vnd.github+json')
    const jwt = sent[0]!.headers['authorization']!.replace('Bearer ', '')
    const [header, payload, signature] = jwt.split('.')
    const ok = createVerify('RSA-SHA256')
      .update(`${header}.${payload}`)
      .verify(PUBLIC, signature!, 'base64url')
    expect(ok).toBe(true)
    const t = Math.floor(Date.UTC(2026, 11, 4, 21, 0, 0) / 1000)
    expect(JSON.parse(Buffer.from(payload!, 'base64url').toString())).toEqual({
      iat: t - 60,
      exp: t + 540,
      iss: '123456',
    })
  })

  it('gives 502 when GitHub refuses the key of the app', async () => {
    const { deps: d } = deps([json({ message: 'A JSON web token could not be decoded' }, 401)])
    const res = await handle(new Request('https://kiln-auth.ember-workbench.dev/health'), d)
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'GitHub refused the key of the app (HTTP 401)' })
  })
})

describe('the config', () => {
  it('names each missing key, and never a value', async () => {
    const { KILN_CLIENT_SECRET: _s, KILN_PRIVATE_KEY: _k, ...partial } = ENV
    const { deps: d, logs } = deps([], partial)
    const res = await handle(post('/auth/token', { code: 'x', redirectUri: ORIGIN }), d)
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({
      error: 'The worker has no KILN_CLIENT_SECRET, KILN_PRIVATE_KEY',
    })
    expect(logs.join('\n')).not.toContain(ENV.KILN_CLIENT_ID)
  })

  it('gives 404 for another route', async () => {
    const res = await handle(
      new Request('https://kiln-auth.ember-workbench.dev/admin'),
      deps([]).deps,
    )
    expect(res.status).toBe(404)
  })
})

describe('the logs (NFR-3)', () => {
  it('have the route, the status and the time, and never a token, a code, a key or a body', async () => {
    const { deps: d, logs } = deps([
      json(TOKENS),
      json(TOKENS),
      json({ error: 'bad_verification_code' }),
      json({ id: 1, slug: 'kiln', client_id: 'Iv23liKilnTest' }),
    ])
    await handle(post('/auth/token', { code: 'code-6f1c2a', redirectUri: ORIGIN }), d)
    await handle(post('/auth/refresh', { refreshToken: 'ghr_secret_refresh' }), d)
    await handle(post('/auth/token', { code: 'code-old', redirectUri: ORIGIN }), d)
    await handle(new Request('https://kiln-auth.ember-workbench.dev/health'), d)
    await handle(post('/auth/token', { code: 'code-evil' }, 'https://evil.example'), d)
    expect(logs).toEqual([
      expect.stringMatching(/^POST \/auth\/token 200 \d+ms$/),
      expect.stringMatching(/^POST \/auth\/refresh 200 \d+ms$/),
      expect.stringMatching(/^POST \/auth\/token 400 \d+ms$/),
      expect.stringMatching(/^GET \/health 200 \d+ms$/),
      expect.stringMatching(/^POST \/auth\/token 403 \d+ms$/),
    ])
    const all = logs.join('\n')
    for (const secret of ['code-', 'ghr_', 'ghu_', SECRET, KEY.slice(40, 80), 'redirectUri'])
      expect(all).not.toContain(secret)
  })
})
