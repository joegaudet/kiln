import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

const joined = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * The screen of the desktop app when gh has no github.com account (FR-2): the command
 * `gh auth login` with Copy, and Check again.
 */
@Harness({ host: testId('kiln-gh-sign-in') })
export class GhSignInHarness extends ComponentHarness {
  /** The title of the screen. */
  async title(): Promise<string> {
    return joined(await this.elementBy(testId('kiln-gh-sign-in-title')).text())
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
    return joined(await this.elementBy(testId('kiln-gh-sign-in-status')).text())
  }
}
