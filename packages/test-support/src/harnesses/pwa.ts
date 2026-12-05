import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

const joined = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The prompt after a new release of the PWA (FR-4): its text and Reload. */
@Harness({ host: testId('kiln-update') })
export class UpdatePromptHarness extends ComponentHarness {
  /** The text, for example "A new version of Kiln is ready." */
  async text(): Promise<string> {
    return joined(await this.elementBy(testId('kiln-update-text')).text())
  }

  /** Clicks Reload. */
  async reload(): Promise<void> {
    await this.elementBy(role('button', { name: 'Reload' })).click()
  }
}

/** The list page with no network (FR-4): the message, and Try again. */
@Harness({ host: testId('kiln-offline') })
export class OfflineHarness extends ComponentHarness {
  /** The title, "No network". */
  async title(): Promise<string> {
    return joined(await this.elementBy(testId('kiln-offline-title')).text())
  }

  /** The text under the title. */
  async description(): Promise<string> {
    return joined(await this.elementBy(testId('kiln-offline-description')).text())
  }

  /** Clicks Try again. */
  async tryAgain(): Promise<void> {
    await this.elementBy(role('button', { name: 'Try again' })).click()
  }
}
