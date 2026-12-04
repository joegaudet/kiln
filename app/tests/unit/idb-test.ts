import { module, test } from 'qunit'
import { IdbKeyStore, TokenStore } from '@kiln/web'

let n = 0

/** A new database for each test, deleted at the end. */
function freshStore(): { store: IdbKeyStore; done: () => Promise<void> } {
  const name = `kiln-test-${Date.now()}-${n++}`
  const store = new IdbKeyStore(name)
  return {
    store,
    done: async () => {
      store.close()
      await new Promise(resolve => {
        const request = indexedDB.deleteDatabase(name)
        request.onsuccess = request.onerror = request.onblocked = resolve
      })
    },
  }
}

module('Unit | IdbKeyStore (NFR-4)', function () {
  test('stores, reads and deletes a value', async function (assert) {
    const { store, done } = freshStore()
    try {
      assert.strictEqual(await store.get('x'), undefined)

      await store.put('x', { iv: new Uint8Array([1, 2]), data: new ArrayBuffer(4) })
      const value = (await store.get('x')) as { iv: Uint8Array; data: ArrayBuffer }
      assert.deepEqual([...value.iv], [1, 2])
      assert.strictEqual(value.data.byteLength, 4)

      await store.delete('x')
      assert.strictEqual(await store.get('x'), undefined)
    } finally {
      await done()
    }
  })

  test('keeps a key that does not export, and a new page on the device opens the token', async function (assert) {
    const { store, done } = freshStore()
    try {
      await new TokenStore(store).seal('ghr_refresh')
      store.close()

      const again = new IdbKeyStore(store.name)
      assert.strictEqual(await new TokenStore(again).open(), 'ghr_refresh')
      const key = (await again.get('key')) as CryptoKey
      assert.false(key.extractable)
      again.close()
    } finally {
      await done()
    }
  })
})
