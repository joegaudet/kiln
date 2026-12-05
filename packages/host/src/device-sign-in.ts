// The app sign-in screen of the desktop (plan FR-2, DEC-25; rebuild plan FR-9): a Switchyard
// machine with one state for each step. The user runs `gh auth login` and checks again, or signs
// in with the Kiln GitHub App by the device flow. The main process keeps the device code and the
// tokens; the machine gets the user code and the login only (NFR-1).
import { always, invoke, Machine, onEntry, onExit, State, transition } from '@switchyard-ts/core'
import type { Account, DeviceCode, DeviceSignInPort } from './host.ts'

export class DeviceSignInState extends State {
  declare private readonly brand: never
  /** The screen offers gh auth login, Check again and the sign-in with the app. */
  static Idle = DeviceSignInState.of('idle')
  /** Kiln lists the accounts of gh again. */
  static Checking = DeviceSignInState.of('checking')
  /** The main process asks GitHub for a code. */
  static Requesting = DeviceSignInState.of('requesting')
  /** The screen shows the code, and Kiln waits until the user approves the app on GitHub. */
  static Waiting = DeviceSignInState.of('waiting')
  /** The user approved the app. Kiln uses the account. */
  static SigningIn = DeviceSignInState.of('signingIn')
  /** Kiln has an account. The page shows the list. */
  static SignedIn = DeviceSignInState.of('signedIn')
  /** A step failed. The screen shows the error, and Start again. */
  static Failed = DeviceSignInState.of('failed')
}

export interface DeviceSignInDeps {
  /** The device flow of the host, or null on a host that has none. */
  device: DeviceSignInPort | null
  /** Lists the accounts of gh again. True when gh has an account now. */
  checkAccounts(): Promise<boolean>
  /** Uses the account that the user approved on GitHub. */
  signedIn(account: Account): Promise<void>
  /** Sees the stop of a wait in the main process. Ember wraps it in a test waiter. */
  track?: <T>(promise: Promise<T>) => Promise<T>
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

export class DeviceSignIn extends Machine<DeviceSignInState> {
  /** The code to enter on GitHub, in Waiting. */
  code: DeviceCode | null = null
  /** Why the last step failed, in Failed. */
  error: string | null = null
  /** The last Check again found no account of gh. */
  noAccount = false
  /** The last Check again found an account of gh. */
  found = false
  /** The account that the user approved on GitHub. */
  account: Account | null = null

  /** The wait for the user that runs now, in Waiting. */
  #wait: { device: DeviceSignInPort; open: boolean } | null = null

  readonly #deps: DeviceSignInDeps

  constructor(deps: DeviceSignInDeps) {
    super()
    this.#deps = deps
  }

  /** True when the host has the device flow: the desktop app. */
  get hasDevice(): boolean {
    return this.#deps.device !== null
  }

  /** Lists the accounts of gh again, after `gh auth login` in a terminal. */
  @transition({
    from: [DeviceSignInState.Idle, DeviceSignInState.Failed],
    to: DeviceSignInState.Checking,
  })
  check(): void {
    this.error = null
    this.noAccount = false
    this.found = false
  }

  @invoke(DeviceSignInState.Checking, {
    onDone: DeviceSignInState.Idle,
    onError: DeviceSignInState.Failed,
  })
  async listAccounts(signal: AbortSignal): Promise<void> {
    try {
      const found = await this.#deps.checkAccounts()
      if (signal.aborted) return
      this.found = found
      this.noAccount = !found
    } catch (error) {
      if (!signal.aborted) this.error = messageOf(error)
      throw error
    }
  }

  @always({
    from: DeviceSignInState.Idle,
    to: DeviceSignInState.SignedIn,
    guard: (m: DeviceSignIn) => m.found,
  })
  foundAccount(): void {}

  /** Signs in with the Kiln GitHub App, or starts again after an error. */
  @transition({
    from: [DeviceSignInState.Idle, DeviceSignInState.Failed],
    to: DeviceSignInState.Requesting,
    guard: (m: DeviceSignIn) => m.hasDevice,
  })
  signInWithApp(): void {
    this.error = null
    this.noAccount = false
    this.code = null
    this.account = null
  }

  @invoke(DeviceSignInState.Requesting, {
    onDone: DeviceSignInState.Waiting,
    onError: DeviceSignInState.Failed,
  })
  async request(signal: AbortSignal): Promise<void> {
    const device = this.#device()
    const stop = this.#stopOn(signal, device)
    try {
      const code = await device.start()
      if (signal.aborted) return
      this.code = code
    } catch (error) {
      if (!signal.aborted) this.error = messageOf(error)
      throw error
    } finally {
      stop()
    }
  }

  /**
   * Waits until the user approves the app on GitHub. It is not an `@invoke`: in Ember, Switchyard
   * gives each invoke promise to a test waiter, and the user can take minutes. A step that leaves
   * Waiting before the answer stops the wait (`stopWaiting`).
   */
  @onEntry(DeviceSignInState.Waiting)
  waitForUser(): void {
    const device = this.#device()
    const wait = { device, open: true }
    this.#wait = wait
    // Only the first answer counts, and only while the screen waits for it.
    const settle = (then: () => void) => {
      if (!wait.open) return
      wait.open = false
      this.#wait = null
      then()
    }
    device.wait().then(
      account => settle(() => this.approved(account)),
      (error: unknown) => settle(() => this.refused(messageOf(error))),
    )
  }

  /** A Cancel, or the screen that goes, stops the poll of the main process. */
  @onExit(DeviceSignInState.Waiting)
  stopWaiting(): void {
    const wait = this.#wait
    this.#wait = null
    if (wait === null || !wait.open) return
    wait.open = false
    const track = this.#deps.track ?? (<T>(promise: Promise<T>) => promise)
    void track(wait.device.cancel())
  }

  /** The user approved the app on GitHub. */
  @transition({ from: DeviceSignInState.Waiting, to: DeviceSignInState.SigningIn })
  approved(account: Account): void {
    this.code = null
    this.account = account
  }

  /** GitHub stopped the sign-in, for example when the code expired. */
  @transition({ from: DeviceSignInState.Waiting, to: DeviceSignInState.Failed })
  refused(message: string): void {
    this.code = null
    this.error = message
  }

  @invoke(DeviceSignInState.SigningIn, {
    onDone: DeviceSignInState.SignedIn,
    onError: DeviceSignInState.Failed,
  })
  async useAccount(signal: AbortSignal): Promise<void> {
    const account = this.account
    if (account === null) return
    try {
      await this.#deps.signedIn(account)
    } catch (error) {
      if (!signal.aborted) this.error = messageOf(error)
      throw error
    }
  }

  /** Stops the sign-in with the app. The wait of the main process stops too. */
  @transition({
    from: [DeviceSignInState.Requesting, DeviceSignInState.Waiting],
    to: DeviceSignInState.Idle,
  })
  cancel(): void {
    this.code = null
  }

  #device(): DeviceSignInPort {
    const device = this.#deps.device
    if (device === null) throw new Error('This host has no sign-in with the app.')
    return device
  }

  /**
   * A Cancel, or the screen that goes, aborts the signal of the step: the main process then
   * stops its request or its poll. The listener goes when the step ends by itself.
   */
  #stopOn(signal: AbortSignal, device: DeviceSignInPort): () => void {
    const track = this.#deps.track ?? (<T>(promise: Promise<T>) => promise)
    const onAbort = () => void track(device.cancel())
    signal.addEventListener('abort', onAbort, { once: true })
    return () => signal.removeEventListener('abort', onAbort)
  }
}
