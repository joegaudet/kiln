import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

/** The account switch in the bar (FR-2): one item for each account of the host. */
@Harness({ host: testId('kiln-account-switch') })
export class AccountSwitchHarness extends ComponentHarness {
  /** The logins, in the order of the host. */
  async accounts(): Promise<string[]> {
    return (await this.elementBy(role('radio')).texts()).map(t => t.trim())
  }

  /** The login of the selected account. */
  async selected(): Promise<string> {
    const radios = await this.elementBy(role('radio')).filter(
      async radio => (await radio.attribute('aria-checked')) === 'true',
    )
    return radios.length === 1 ? (await radios[0]!.text()).trim() : ''
  }

  /** Selects the account with this login. */
  async select(login: string): Promise<void> {
    await this.elementBy(role('radio', { name: login })).click()
  }
}
