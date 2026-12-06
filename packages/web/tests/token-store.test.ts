import { describe, expect, it } from 'vitest'
import { MemoryKeyStore, TokenStore } from '@kiln/web'

describe('TokenStore (NFR-4)', () => {
  it('seals the refresh token, and a new store on the same device opens it', async () => {
    const keys = new MemoryKeyStore()
    await new TokenStore(keys).seal('ghr_refresh')

    await expect(new TokenStore(keys).open()).resolves.toBe('ghr_refresh')
  })

  it('stores cipher text and a key that does not export', async () => {
    const keys = new MemoryKeyStore()
    await new TokenStore(keys).seal('ghr_refresh')

    const stored = [...keys.values.values()]
    expect(
      JSON.stringify(stored, (_k, v: unknown) => (v instanceof Uint8Array ? [...v] : v)),
    ).not.toContain('ghr_refresh')
    const key = stored.find((value): value is CryptoKey => value instanceof CryptoKey)
    expect(key?.extractable).toBe(false)
    await expect(crypto.subtle.exportKey('raw', key!)).rejects.toThrow()
  })

  it('opens nothing on a device with no token', async () => {
    await expect(new TokenStore(new MemoryKeyStore()).open()).resolves.toBeNull()
  })

  it('clear deletes the token and the key', async () => {
    const keys = new MemoryKeyStore()
    const store = new TokenStore(keys)
    await store.seal('ghr_refresh')

    await store.clear()

    expect(keys.values.size).toBe(0)
    await expect(store.open()).resolves.toBeNull()
  })

  it('a token that does not open gives null, and is deleted', async () => {
    const keys = new MemoryKeyStore()
    const store = new TokenStore(keys)
    await store.seal('ghr_refresh')
    await keys.put(
      'key',
      await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt',
      ]),
    )

    await expect(store.open()).resolves.toBeNull()
    expect(keys.values.size).toBe(0)
  })
})
