// The vault of the app accounts on safeStorage of Electron (ADR-0005). Kiln uses the async API:
// the sync API is deprecated in Electron 45. On Linux with no secret store, safeStorage uses a
// fixed password (`basic_text`), so Kiln writes nothing to the disk there.
// https://github.com/electron/electron/blob/v45.6.1/docs/api/safe-storage.md
import type { Vault } from './app-accounts.ts'

/** The part of safeStorage that Kiln uses. */
export interface SafeStorage {
  isAsyncEncryptionAvailable(): Promise<boolean>
  getSelectedStorageBackend(): string
  encryptStringAsync(plainText: string): Promise<Buffer>
  decryptStringAsync(encrypted: Buffer): Promise<{ shouldReEncrypt: boolean; result: string }>
}

export function safeStorageVault(storage: SafeStorage, platform: string): Vault {
  return {
    available: async () =>
      (await storage.isAsyncEncryptionAvailable()) &&
      !(platform === 'linux' && storage.getSelectedStorageBackend() === 'basic_text'),
    encrypt: async text => new Uint8Array(await storage.encryptStringAsync(text)),
    decrypt: async bytes => {
      const { result, shouldReEncrypt } = await storage.decryptStringAsync(Buffer.from(bytes))
      return { text: result, reEncrypt: shouldReEncrypt }
    },
  }
}
