import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

const joined = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The button of the app: its name after an error is Start again (rebuild FR-9). */
const APP_BUTTON = /^(Sign in with the Kiln GitHub App|Start again)$/

/**
 * The screen of the desktop app with no account (FR-2): the command `gh auth login` with Copy
 * and Check again, or the sign-in with the Kiln GitHub App by the device flow (DEC-25).
 */
@Harness({ host: testId('kiln-gh-sign-in') })
export class GhSignInHarness extends ComponentHarness {
  /** The title of the screen. */
  async title(): Promise<string> {
    return this.#text('kiln-gh-sign-in-title')
  }

  /** The text under the title of the empty state. */
  async description(): Promise<string> {
    return this.#text('kiln-gh-sign-in-description')
  }

  /** The command to run in a terminal. */
  async command(): Promise<string> {
    return this.elementBy(role('textbox', { name: 'The command to sign in to gh' })).inputValue()
  }

  /** Copies the command. */
  async copy(): Promise<void> {
    await this.elementBy(role('button', { name: 'Copy the command' })).click()
  }

  /** Lists the accounts of gh again. */
  async checkAgain(): Promise<void> {
    await this.elementBy(role('button', { name: 'Check again' })).click()
  }

  /** The text after Copy or Check again, or "". */
  async status(): Promise<string> {
    return this.#text('kiln-gh-sign-in-status')
  }

  /** True when the screen offers the sign-in with the Kiln GitHub App. */
  async offersApp(): Promise<boolean> {
    return (await this.#appButton().count()) === 1
  }

  /** Clicks Sign in with the Kiln GitHub App, or Start again after an error. */
  async signInWithApp(): Promise<void> {
    await this.#appButton().click()
  }

  /** The name of the button of the app: "Sign in with the Kiln GitHub App" or "Start again". */
  async appLabel(): Promise<string> {
    const button = this.#appButton()
    return (await button.count()) === 0 ? '' : joined(await button.text())
  }

  /** The code to enter on GitHub, or "" when no sign-in with the app runs. */
  async userCode(): Promise<string> {
    return this.#text('kiln-device-code')
  }

  /** The link to the page of GitHub where the user enters the code: its URL and its target. */
  async githubPage(): Promise<{ href: string; target: string }> {
    const link = this.elementBy(role('link', { name: 'Open GitHub to enter the code' }))
    return {
      href: (await link.attribute('href')) ?? '',
      target: (await link.attribute('target')) ?? '',
    }
  }

  /** Copies the code. */
  async copyCode(): Promise<void> {
    await this.elementBy(role('button', { name: 'Copy the code' })).click()
  }

  /** Stops the sign-in with the app. */
  async cancel(): Promise<void> {
    await this.elementBy(role('button', { name: 'Cancel' })).click()
  }

  /** The text of the sign-in with the app, for example after Copy the code, or "". */
  async deviceStatus(): Promise<string> {
    return this.#text('kiln-device-status')
  }

  /** The error of the last sign-in with the app, or "". */
  async error(): Promise<string> {
    return this.#text('kiln-gh-sign-in-error')
  }

  /** The text after a sign-out, or "". */
  async notice(): Promise<string> {
    return this.#text('kiln-gh-sign-in-notice')
  }

  #appButton() {
    return this.elementBy(role('button', { name: APP_BUTTON }))
  }

  async #text(id: string): Promise<string> {
    const part = this.elementBy(testId(id))
    return (await part.count()) === 0 ? '' : joined(await part.text())
  }
}
