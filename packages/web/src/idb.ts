// The KeyStore of the PWA (NFR-4): one IndexedDB object store. IndexedDB keeps a CryptoKey by
// the structured clone, so the key that no script can export stays on the device.
// https://developer.mozilla.org/docs/Web/API/IndexedDB_API
import type { KeyStore } from './token-store.ts'

const STORE = 'keys'

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB failed'))
  })

export class IdbKeyStore implements KeyStore {
  readonly name: string
  readonly #factory: IDBFactory
  #db: Promise<IDBDatabase> | null = null

  constructor(name = 'kiln', factory: IDBFactory = globalThis.indexedDB) {
    this.name = name
    this.#factory = factory
  }

  async get(name: string): Promise<unknown> {
    return done((await this.#store('readonly')).get(name))
  }

  async put(name: string, value: unknown): Promise<void> {
    await done((await this.#store('readwrite')).put(value, name))
  }

  async delete(name: string): Promise<void> {
    await done((await this.#store('readwrite')).delete(name))
  }

  /** Closes the database. The next call opens it again. */
  close(): void {
    void this.#db?.then(db => db.close())
    this.#db = null
  }

  async #store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    this.#db ??= new Promise((resolve, reject) => {
      const request = this.#factory.open(this.name, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB did not open'))
    })
    return (await this.#db).transaction(STORE, mode).objectStore(STORE)
  }
}
