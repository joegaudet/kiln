import { describe, expect, it, vi } from 'vitest'
import { desktopConfig, HOSTED_SERVER } from '../src/config.ts'
import { sleep } from '../src/device-flow.ts'
import { safeStorageVault, type SafeStorage } from '../src/vault.ts'

describe('the settings of the main process (FR-2, FR-29)', () => {
  it('uses the hosted server, and the client ID of the Kiln GitHub App', () => {
    expect(desktopConfig({}, true)).toEqual({
      clientId: 'Iv23li90RjebJMqZimsq',
      server: HOSTED_SERVER,
    })
  })

  it('takes the client ID and the server of a team from the environment', () => {
    expect(
      desktopConfig({ KILN_CLIENT_ID: 'Iv23liTeam', KILN_SERVER: 'https://auth.acme.dev' }, true),
    ).toEqual({ clientId: 'Iv23liTeam', server: 'https://auth.acme.dev' })
  })

  it('sends GitHub calls to a fake GitHub only in a build that is not packaged', () => {
    const env = {
      KILN_DEV_GITHUB_URL: 'http://127.0.0.1:4001',
      KILN_DEV_API_URL: 'http://127.0.0.1:4001/api',
    }

    expect(desktopConfig(env, false)).toEqual({
      clientId: 'Iv23li90RjebJMqZimsq',
      server: HOSTED_SERVER,
      githubUrl: 'http://127.0.0.1:4001',
      apiUrl: 'http://127.0.0.1:4001/api',
    })
    expect(desktopConfig(env, true)).toEqual({
      clientId: 'Iv23li90RjebJMqZimsq',
      server: HOSTED_SERVER,
    })
  })
})

describe('the vault of the app accounts: safeStorage of Electron (ADR-0005)', () => {
  const storage = (backend: string, available = true): SafeStorage => ({
    isAsyncEncryptionAvailable: async () => available,
    getSelectedStorageBackend: () => backend,
    encryptStringAsync: async text => Buffer.from(`sealed:${text}`),
    decryptStringAsync: async bytes => ({
      result: bytes.toString().replace(/^sealed:/, ''),
      shouldReEncrypt: true,
    }),
  })

  it('seals and opens text with the async API', async () => {
    const vault = safeStorageVault(storage('gnome_libsecret'), 'linux')

    const sealed = await vault.encrypt('{"a":1}')

    expect(await vault.available()).toBe(true)
    expect(await vault.decrypt(sealed)).toEqual({ text: '{"a":1}', reEncrypt: true })
  })

  it('is not available on Linux with no secret store (basic_text)', async () => {
    expect(await safeStorageVault(storage('basic_text'), 'linux').available()).toBe(false)
    expect(await safeStorageVault(storage('unknown'), 'darwin').available()).toBe(true)
    expect(await safeStorageVault(storage('kwallet6', false), 'linux').available()).toBe(false)
  })
})

describe('the wait between two polls', () => {
  it('waits, and stops at once with the reason of a cancel', async () => {
    vi.useFakeTimers()
    try {
      const done = vi.fn()
      void sleep(5000, new AbortController().signal).then(done)
      await vi.advanceTimersByTimeAsync(4999)
      expect(done).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1)
      expect(done).toHaveBeenCalled()

      const stop = new AbortController()
      const cancelled = sleep(5000, stop.signal)
      stop.abort(new Error('You cancelled the sign-in.'))
      await expect(cancelled).rejects.toThrow('You cancelled the sign-in.')
      await expect(sleep(1, stop.signal)).rejects.toThrow('You cancelled the sign-in.')
    } finally {
      vi.useRealTimers()
    }
  })
})
