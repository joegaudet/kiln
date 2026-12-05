import Component from '@glimmer/component'
import { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { on } from '@ember/modifier'
import { isDestroying } from '@ember/destroyable'
import { waitForPromise } from '@ember/test-waiters'
import {
  Alert,
  Button,
  Empty,
  FieldSeparator,
  InputGroup,
  Kbd,
  Spinner,
} from '@ember-joinery/ember'
import type { DeviceCode } from '@kiln/host'
import { REVOKE_URL } from '@kiln/web'
import type ClipboardService from 'kiln/services/clipboard'
import type HostService from 'kiln/services/host'

/** The command that adds a github.com account to gh. */
export const GH_LOGIN = 'gh auth login'

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * The desktop app with no account (FR-2). The user runs `gh auth login` in a terminal, then
 * clicks Check again. Or the user signs in with the Kiln GitHub App by the device flow (DEC-25):
 * the screen shows the code, and the user enters it on the page of GitHub. The main process keeps
 * the device code and the tokens; the page gets the code and the login only (NFR-1).
 */
export default class GhSignIn extends Component {
  @service declare host: HostService
  @service declare clipboard: ClipboardService

  /** The text after Copy or Check again. */
  @tracked status = ''
  @tracked checking = false

  /** The code of the sign-in with the app that runs now, or null. */
  @tracked code: DeviceCode | null = null
  /** True while the main process asks GitHub for a code. */
  @tracked starting = false
  /** The text of the sign-in with the app, for example after Copy the code. */
  @tracked deviceStatus = ''
  /** Why the last sign-in with the app stopped, or "". */
  @tracked error = ''

  #cancelled = false

  copy = (): Promise<void> =>
    waitForPromise(
      this.clipboard.write(GH_LOGIN).then(
        () => this.#say('Kiln copied the command.'),
        () => this.#say('Kiln could not copy the command. Select it, then copy it.'),
      ),
    )

  checkAgain = async (): Promise<void> => {
    this.checking = true
    this.status = ''
    try {
      const found = await waitForPromise(this.host.checkAccounts())
      if (!found) this.#say('gh has no github.com account yet.')
    } finally {
      if (!isDestroying(this)) this.checking = false
    }
  }

  signInWithApp = async (): Promise<void> => {
    const device = this.host.deviceSignIn
    if (device === null) return
    this.error = ''
    this.starting = true
    this.#cancelled = false
    try {
      this.code = await waitForPromise(device.start())
    } catch (error) {
      return this.#stop(error)
    } finally {
      if (!isDestroying(this)) this.starting = false
    }
    this.deviceStatus = 'Kiln waits until you approve the app on GitHub.'
    try {
      // Not a test waiter: the wait lasts until the user approves the app on GitHub.
      const account = await device.wait()
      await waitForPromise(this.host.signedInWithApp(account))
    } catch (error) {
      this.#stop(error)
    }
  }

  copyCode = (): Promise<void> => {
    const code = this.code
    if (code === null) return Promise.resolve()
    return waitForPromise(
      this.clipboard.write(code.userCode).then(
        () => this.#device('Kiln copied the code.'),
        () => this.#device('Kiln could not copy the code. Type it on GitHub.'),
      ),
    )
  }

  cancel = (): Promise<void> => {
    this.#cancelled = true
    this.code = null
    return waitForPromise(this.host.deviceSignIn?.cancel() ?? Promise.resolve())
  }

  /** A sign-in that stopped: the error shows, but not after a Cancel of the user. */
  #stop(error: unknown): void {
    if (isDestroying(this)) return
    this.code = null
    this.deviceStatus = ''
    if (!this.#cancelled) this.error = messageOf(error)
  }

  #say(text: string): void {
    if (!isDestroying(this)) this.status = text
  }

  #device(text: string): void {
    if (!isDestroying(this)) this.deviceStatus = text
  }

  <template>
    <section class='kiln-list' data-test-kiln-gh-sign-in>
      <h1 class='kiln-title' data-test-kiln-gh-sign-in-title>Sign in to GitHub</h1>
      <Empty class='kiln-empty' as |e|>
        <e.Header>
          <e.Title>Kiln has no GitHub account</e.Title>
          <e.Description data-test-kiln-gh-sign-in-description>Sign in with gh auth login, or sign
            in with the Kiln GitHub App.</e.Description>
        </e.Header>
        <e.Content class='kiln-gh-sign-in-actions'>
          {{#if this.host.signedOut}}
            <Alert role='status' as |notice|>
              <notice.Description data-test-kiln-gh-sign-in-notice>
                You signed out. Kiln deleted its tokens on this computer. To remove the access of
                Kiln too,
                <a href={{REVOKE_URL}} target='_blank' rel='noopener noreferrer'>revoke the Kiln app
                  on GitHub</a>.
              </notice.Description>
            </Alert>
          {{/if}}
          {{#if this.error}}
            <Alert @variant='destructive' class='kiln-error' as |alert|>
              <alert.Description data-test-kiln-gh-sign-in-error>{{this.error}}</alert.Description>
            </Alert>
          {{/if}}
          {{#if this.code}}
            <div class='kiln-device' data-test-kiln-device>
              <p class='kiln-muted'>Enter this code on GitHub:</p>
              {{! The user types the code on GitHub, so it is keyboard input: a Joinery Kbd. }}
              <Kbd class='kiln-device-code kiln-mono' data-test-kiln-device-code>
                {{this.code.userCode}}
              </Kbd>
              <div class='kiln-device-actions'>
                <Button
                  @as='a'
                  href={{this.code.verificationUri}}
                  target='_blank'
                  rel='noopener noreferrer'
                >Open GitHub to enter the code</Button>
                <Button @variant='outline' {{on 'click' this.copyCode}}>Copy the code</Button>
                <Button @variant='ghost' {{on 'click' this.cancel}}>Cancel</Button>
              </div>
              <div class='kiln-device-wait'>
                <Spinner @label='Kiln waits for GitHub' />
                <p role='status' class='kiln-muted' data-test-kiln-device-status>
                  {{this.deviceStatus}}
                </p>
              </div>
            </div>
          {{else}}
            <InputGroup class='kiln-gh-command' as |g|>
              <g.Input
                @value={{GH_LOGIN}}
                readonly
                spellcheck='false'
                aria-label='The command to sign in to gh'
                class='kiln-mono'
              />
              <g.Addon @align='inline-end'>
                <g.Button aria-label='Copy the command' {{on 'click' this.copy}}>Copy</g.Button>
              </g.Addon>
            </InputGroup>
            <Button
              @variant='outline'
              disabled={{this.checking}}
              aria-busy={{if this.checking 'true' 'false'}}
              {{on 'click' this.checkAgain}}
            >
              {{#if this.checking}}
                <Spinner @label='Kiln lists the accounts of gh' />
              {{/if}}
              Check again
            </Button>
            <p role='status' class='kiln-muted' data-test-kiln-gh-sign-in-status>{{this.status}}</p>
            {{#if this.host.deviceSignIn}}
              <FieldSeparator>or</FieldSeparator>
              <Button
                disabled={{this.starting}}
                aria-busy={{if this.starting 'true' 'false'}}
                {{on 'click' this.signInWithApp}}
              >
                {{#if this.starting}}
                  <Spinner @label='Kiln asks GitHub for a code' />
                {{/if}}
                Sign in with the Kiln GitHub App
              </Button>
            {{/if}}
          {{/if}}
        </e.Content>
      </Empty>
    </section>
  </template>
}
