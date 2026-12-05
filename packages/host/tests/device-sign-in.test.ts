import { describe, expect, it } from 'vitest'
import { configure, waitFor } from '@switchyard-ts/core'
import { GitHubError, GitHubErrorKind } from '@kiln/github'
import {
  DeviceSignIn,
  DeviceSignInState,
  FakeHost,
  PWA,
  type Account,
  type DeviceCode,
} from '@kiln/host'

const EXPIRED = 'The code expired. Start the sign-in again.'

/**
 * The machine of the app sign-in screen, on a FakeHost. `found` is the answer of Check again.
 * `signedIn` records each account that the host uses.
 */
function setup({ found = false, checkFails = false, device = true } = {}) {
  const host = new FakeHost(device ? {} : { capabilities: PWA })
  const signedIn: Account[] = []
  const tracked: Promise<unknown>[] = []
  const signIn = new DeviceSignIn({
    device: host.deviceSignIn ?? null,
    checkAccounts: async () => {
      if (checkFails) throw new Error('gh did not start')
      return found
    },
    signedIn: async account => void signedIn.push(account),
    track: promise => {
      tracked.push(promise)
      return promise
    },
  })
  signIn.start()
  return { host, signIn, signedIn, tracked }
}

const settles = (signIn: DeviceSignIn, state: DeviceSignInState) =>
  waitFor(signIn, machine => machine.matches(state))

// The app sign-in screen is a Switchyard machine: one state for each step (rebuild FR-9).
describe('DeviceSignIn: the app sign-in screen (rebuild FR-9)', () => {
  it('starts Idle, with no code and no error', () => {
    const { signIn } = setup()

    expect(signIn.matches(DeviceSignInState.Idle)).toBe(true)
    expect(signIn.code).toBeNull()
    expect(signIn.error).toBeNull()
  })

  it('checks the accounts of gh, and goes back to Idle when gh has none', async () => {
    const { signIn } = setup()

    signIn.check()

    expect(signIn.matches(DeviceSignInState.Checking)).toBe(true)
    await settles(signIn, DeviceSignInState.Idle)
    expect(signIn.noAccount).toBe(true)
  })

  it('is signed in when Check again finds an account of gh', async () => {
    const { signIn } = setup({ found: true })

    signIn.check()

    await settles(signIn, DeviceSignInState.SignedIn)
    expect(signIn.noAccount).toBe(false)
  })

  it('fails with the message when gh does not answer', async () => {
    const { signIn } = setup({ checkFails: true })

    signIn.check()

    await settles(signIn, DeviceSignInState.Failed)
    expect(signIn.error).toBe('gh did not start')
  })

  it('asks GitHub for a code, waits, then uses the account that the user approves', async () => {
    const { host, signIn, signedIn } = setup()

    signIn.signInWithApp()

    expect(signIn.matches(DeviceSignInState.Requesting)).toBe(true)
    await settles(signIn, DeviceSignInState.Waiting)
    expect(signIn.code?.userCode).toBe('WDJB-MJHT')
    host.approveDevice('octo-app')
    await settles(signIn, DeviceSignInState.SignedIn)
    expect(signedIn).toEqual([{ login: 'octo-app', source: 'app' }])
    expect(host.deviceCalls).toEqual(['start', 'wait'])
  })

  it('shows Failed with Start again when GitHub answers expired_token', async () => {
    const { host, signIn } = setup()
    signIn.signInWithApp()
    await settles(signIn, DeviceSignInState.Waiting)

    host.failDevice(new GitHubError(GitHubErrorKind.Auth, EXPIRED))
    await settles(signIn, DeviceSignInState.Failed)

    expect(signIn.error).toBe(EXPIRED)
    expect(signIn.code).toBeNull()
    expect(signIn.can.signInWithApp).toBe(true)
    signIn.signInWithApp()
    expect(signIn.matches(DeviceSignInState.Requesting)).toBe(true)
    expect(signIn.error).toBeNull()
  })

  it('fails with the message when GitHub gives no code', async () => {
    const { host, signIn } = setup()
    host.deviceSignIn!.start = async () => {
      throw new GitHubError(GitHubErrorKind.Network, 'GitHub did not answer')
    }

    signIn.signInWithApp()

    await settles(signIn, DeviceSignInState.Failed)
    expect(signIn.error).toBe('GitHub did not answer')
  })

  it('goes back to Idle on Cancel, stops the wait in the main process, and shows no error', async () => {
    const { host, signIn, tracked } = setup()
    signIn.signInWithApp()
    await settles(signIn, DeviceSignInState.Waiting)

    signIn.cancel()

    expect(signIn.matches(DeviceSignInState.Idle)).toBe(true)
    expect(signIn.code).toBeNull()
    await Promise.all(tracked)
    expect(host.deviceCalls).toEqual(['start', 'wait', 'cancel'])
    expect(signIn.matches(DeviceSignInState.Idle)).toBe(true)
    expect(signIn.error).toBeNull()
  })

  it('shows no code that comes after a Cancel', async () => {
    const { host, signIn } = setup()
    let give: (code: DeviceCode) => void = () => {}
    host.deviceSignIn!.start = () => new Promise(resolve => (give = resolve))

    signIn.signInWithApp()
    signIn.cancel()
    give({ ...host.deviceCode })
    await new Promise(done => setTimeout(done, 0))

    expect(signIn.matches(DeviceSignInState.Idle)).toBe(true)
    expect(signIn.code).toBeNull()
  })

  it('stops the wait in the main process when the screen goes', async () => {
    const { host, signIn } = setup()
    signIn.signInWithApp()
    await settles(signIn, DeviceSignInState.Waiting)

    signIn.stop()

    expect(host.deviceCalls).toEqual(['start', 'wait', 'cancel'])
  })

  // In Ember, Switchyard gives each @invoke promise to a test waiter. The user can take minutes
  // on GitHub, so the wait for the user is not an @invoke: a test settles while the code shows.
  it('gives the wait for the user to no test waiter', async () => {
    const pending = new Set<Promise<unknown>>()
    configure({
      track: promise => {
        pending.add(promise)
        promise.then(
          () => pending.delete(promise),
          () => pending.delete(promise),
        )
        return promise
      },
    })
    try {
      const { host, signIn } = setup()
      signIn.signInWithApp()
      await settles(signIn, DeviceSignInState.Waiting)
      await new Promise(done => setTimeout(done, 0))

      expect(pending.size).toBe(0)
      host.approveDevice('octo-app')
      await settles(signIn, DeviceSignInState.SignedIn)
    } finally {
      configure({ track: undefined })
    }
  })

  it('has no sign-in with the app on a host with no device flow', () => {
    const { signIn } = setup({ device: false })

    expect(signIn.can.signInWithApp).toBe(false)
    expect(signIn.can.check).toBe(true)
  })
})
