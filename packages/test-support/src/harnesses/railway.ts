import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * The Railway dialog of the account menu: the project ID and the Railway token of the PR
 * environments. The dialog is in the portal of the app, so it is a root harness.
 */
@Harness({ host: testId('kiln-railway-settings') })
export class RailwaySettingsHarness extends ComponentHarness {
  /** The project ID in its field. The token field is always empty: the page never reads it back. */
  async projectId(): Promise<string> {
    return this.elementBy(testId('kiln-railway-project')).inputValue()
  }

  /** Types the project ID and the token, then saves them. */
  async save(projectId: string, token: string): Promise<void> {
    await this.elementBy(testId('kiln-railway-project')).fill(projectId)
    await this.elementBy(testId('kiln-railway-token')).fill(token)
    await this.elementBy(testId('kiln-railway-save')).click()
  }

  /** Turns Railway off. */
  async remove(): Promise<void> {
    await this.elementBy(testId('kiln-railway-remove')).click()
  }

  /** What the last action did, for example "Railway is on.". */
  async status(): Promise<string> {
    return flat(await this.elementBy(role('status')).text())
  }
}
