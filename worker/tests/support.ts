import { generateKeyPairSync } from 'node:crypto'
import type { WorkerDeps } from '../src/routes.ts'

export const ORIGIN = 'https://kiln.ember-workbench.dev'
export const SECRET = 'cs_7f3e9a11d2c84b5a'
export const { privateKey: KEY, publicKey: PUBLIC } = (() => {
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 })
  return {
    privateKey: pair.privateKey.export({ type: 'pkcs1', format: 'pem' }).toString(),
    publicKey: pair.publicKey,
  }
})()

export const ENV = {
  KILN_APP_ID: '123456',
  KILN_CLIENT_ID: 'Iv23liKilnTest',
  KILN_CLIENT_SECRET: SECRET,
  KILN_PRIVATE_KEY: KEY,
  KILN_ALLOWED_ORIGINS: `${ORIGIN}, http://localhost:4200`,
}

export interface Sent {
  url: string
  method: string
  headers: Record<string, string>
  body: string | undefined
}

/** The worker deps with a fake fetch that answers from a list, a fixed clock and a log list. */
export function deps(answers: (Response | Error)[], env: Record<string, string> = ENV) {
  const sent: Sent[] = []
  const logs: string[] = []
  const d: WorkerDeps = {
    env,
    now: () => Date.UTC(2026, 11, 4, 21, 0, 0),
    log: line => void logs.push(line),
    fetch: (async (input: string | URL | Request, init: RequestInit = {}) => {
      const headers: Record<string, string> = {}
      new Headers(init.headers).forEach((v, k) => (headers[k] = v))
      sent.push({
        url: String(input),
        method: init.method ?? 'GET',
        headers,
        body: typeof init.body === 'string' ? init.body : undefined,
      })
      const answer = answers.shift()
      if (!answer) throw new Error('no answer left')
      if (answer instanceof Error) throw answer
      return answer
    }) as typeof fetch,
  }
  return { deps: d, sent, logs }
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

export function post(path: string, body: unknown, origin: string | null = ORIGIN) {
  return new Request(`https://kiln-auth.ember-workbench.dev${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) },
    body: JSON.stringify(body),
  })
}
