import { ComponentHarness, Harness, testId } from '@harnessed-ts/core'

/** The shell of Kiln: the bar and the main area. */
@Harness({ host: testId('kiln-shell') })
export class ShellHarness extends ComponentHarness {
  /** The brand in the bar. */
  async brand(): Promise<string> {
    return (await this.elementBy(testId('kiln-brand')).text()).trim()
  }

  /**
   * True when the content is wider than the shell, so the page scrolls to the side. The
   * harnessed Query API has no read of the scroll width, so this reads the page: it works only
   * with an in-page driver.
   */
  async scrollsSideways(): Promise<boolean> {
    const shell = globalThis.document?.querySelector('[data-test-kiln-shell]')
    if (!shell) throw new Error('The page has no Kiln shell')
    return shell.scrollWidth > shell.clientWidth
  }

  /** The links of the nav of Kiln in the bar, for example `['Stacks', 'Story stick']`. */
  async nav(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-nav-link')).texts()).map(text => text.trim())
  }

  /** The link of the nav that marks the current page, or an empty text. */
  async navCurrent(): Promise<string> {
    const current = await this.elementBy(testId('kiln-nav-link')).filter(
      async link => (await link.attribute('aria-current')) === 'page',
    )
    return current.length === 1 ? (await current[0]!.text()).trim() : ''
  }

  /** Opens a page with a link of the nav. */
  async openNav(name: string): Promise<void> {
    const links = await this.elementBy(testId('kiln-nav-link')).filter(
      async link => (await link.text()).trim() === name,
    )
    if (links.length !== 1) throw new Error(`There are ${links.length} nav links "${name}"`)
    await links[0]!.click()
  }

  /** The title of the page. */
  async title(): Promise<string> {
    return (await this.elementBy(testId('kiln-title')).text()).trim()
  }
}
