import { describe, expect, it } from 'vitest'
import { MemoryKeyStore, TokenStore, WebHost } from '@kiln/web'

const ENVIRONMENT = {
  pr: { number: 12, repo: 'joegaudet/kiln', branch: 'feat/x' },
  status: 'BUILDING',
  url: null,
  logsUrl: 'https://railway.com/project/p1/service/s1?environmentId=e1&id=d1',
}

function setup(server: string | undefined = 'https://kiln-auth.example') {
  const session = { token: 'ghu_1', login: 'joegaudet', server }
  const sent: { url: string; init: RequestInit }[] = []
  const fetch = async (input: string | URL | Request, init: RequestInit = {}) => {
    sent.push({ url: String(input), init })
    return new Response(JSON.stringify({ environments: [ENVIRONMENT] }), {
      headers: { 'content-type': 'application/json' },
    })
  }
  const keys = new MemoryKeyStore()
  const host = new WebHost(session, fetch as typeof globalThis.fetch, new TokenStore(keys))
  return { host, sent, keys }
}

describe('WebHost: the PR environments of Railway', () => {
  it('is off until the user sets a project and a token, and calls nothing', async () => {
    const { host, sent } = setup()
    await expect(host.railway!.settings()).resolves.toBeNull()
    await expect(host.railway!.environments()).resolves.toBeNull()
    expect(sent).toEqual([])
  })

  it('asks the server for the environments, with the token in the authorization header', async () => {
    const { host, sent } = setup()
    await host.railway!.configure({ projectId: 'p1', token: 'rw_secret' })

    await expect(host.railway!.environments()).resolves.toEqual([ENVIRONMENT])
    expect(sent).toHaveLength(1)
    expect(sent[0]!.url).toBe('https://kiln-auth.example/railway/environments')
    expect(sent[0]!.init.method).toBe('POST')
    expect(new Headers(sent[0]!.init.headers).get('authorization')).toBe('Bearer rw_secret')
    expect(JSON.parse(String(sent[0]!.init.body))).toEqual({ projectId: 'p1' })
  })

  it('seals the token: the store holds no plain text, and settings give only the project', async () => {
    const { host, keys } = setup()
    await host.railway!.configure({ projectId: 'p1', token: 'rw_secret' })

    const stored = JSON.stringify([...keys.values.values()], (_k, v: unknown) =>
      v instanceof Uint8Array ? [...v] : v,
    )
    expect(stored).not.toContain('rw_secret')
    await expect(host.railway!.settings()).resolves.toEqual({ projectId: 'p1' })
  })

  it('turns Railway off again with configure(null)', async () => {
    const { host } = setup()
    await host.railway!.configure({ projectId: 'p1', token: 'rw_secret' })
    await host.railway!.configure(null)
    await expect(host.railway!.settings()).resolves.toBeNull()
  })

  it('gives an error with the text of the server when the server refuses', async () => {
    const session = { token: 'ghu_1', login: 'joegaudet', server: 'https://kiln-auth.example' }
    const fetch = async () =>
      new Response(JSON.stringify({ error: 'This worker has no Railway' }), { status: 501 })
    const host = new WebHost(session, fetch, new TokenStore(new MemoryKeyStore()))
    await host.railway!.configure({ projectId: 'p1', token: 'rw_secret' })
    await expect(host.railway!.environments()).rejects.toThrow('This worker has no Railway')
  })

  it('has no Railway port with no store', () => {
    const host = new WebHost({ token: null, login: null }, globalThis.fetch)
    expect(host.railway).toBeUndefined()
  })
})
