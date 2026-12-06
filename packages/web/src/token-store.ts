// The owner of the tokens of the PWA (NFR-4). The user token stays in memory, in the sign-in
// machine. The refresh token is sealed with AES-GCM and a WebCrypto key that no script can
// export, and both go into IndexedDB (idb.ts). No token goes into localStorage, sessionStorage,
// a cookie or a cache.

/** Where the sealed token and its key go: IndexedDB in the PWA, a Map in a test. */
export interface KeyStore {
  get(name: string): Promise<unknown>
  put(name: string, value: unknown): Promise<void>
  delete(name: string): Promise<void>
}

const KEY = 'key'
const TOKEN = 'refresh-token'

interface Sealed {
  iv: Uint8Array<ArrayBuffer>
  data: ArrayBuffer
}

export class TokenStore {
  readonly #keys: KeyStore
  readonly #subtle: SubtleCrypto

  constructor(keys: KeyStore, subtle: SubtleCrypto = globalThis.crypto.subtle) {
    this.#keys = keys
    this.#subtle = subtle
  }

  /** Seals the refresh token. A token sealed before is replaced. */
  async seal(refreshToken: string): Promise<void> {
    const key = await this.#key()
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12))
    const data = await this.#subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(refreshToken),
    )
    await this.#keys.put(TOKEN, { iv, data } satisfies Sealed)
  }

  /** The refresh token, or null. A token that does not open is deleted. */
  async open(): Promise<string | null> {
    const sealed = (await this.#keys.get(TOKEN)) as Sealed | undefined
    const key = await this.#keys.get(KEY)
    if (sealed === undefined || !(key instanceof CryptoKey)) return null
    try {
      const plain = await this.#subtle.decrypt({ name: 'AES-GCM', iv: sealed.iv }, key, sealed.data)
      return new TextDecoder().decode(plain)
    } catch {
      await this.clear()
      return null
    }
  }

  /** Deletes the token and its key (Sign out, or a refresh that the server refuses). */
  async clear(): Promise<void> {
    await this.#keys.delete(TOKEN)
    await this.#keys.delete(KEY)
  }

  async #key(): Promise<CryptoKey> {
    const existing = await this.#keys.get(KEY)
    if (existing instanceof CryptoKey) return existing
    const key = await this.#subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ])
    await this.#keys.put(KEY, key)
    return key
  }
}

/** A KeyStore in memory, for tests and for a browser with no IndexedDB. */
export class MemoryKeyStore implements KeyStore {
  readonly values = new Map<string, unknown>()

  async get(name: string): Promise<unknown> {
    return this.values.get(name)
  }

  async put(name: string, value: unknown): Promise<void> {
    this.values.set(name, value)
  }

  async delete(name: string): Promise<void> {
    this.values.delete(name)
  }
}
