import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

/** The computed colours of the brand of Kiln (FR-20), as `rgb()` texts. */
export interface BrandColors {
  bar: string
  canvas: string
  primary: string
}

/** The shell of Kiln: the bar and the main area. */
@Harness({ host: testId('kiln-shell') })
export class ShellHarness extends ComponentHarness {
  /** The brand in the bar. */
  async brand(): Promise<string> {
    return (await this.elementBy(testId('kiln-brand')).text()).trim()
  }

  /** The `src` of the Kiln gem in the bar, for example `/icons/kiln-gem.svg`. */
  async gem(): Promise<string> {
    return (await this.elementBy(testId('kiln-gem')).attribute('src')) ?? ''
  }

  /**
   * The colours of the bar, of the canvas and of the first primary button (FR-20). The harnessed
   * Query API has no read of a computed style, so this reads the page: in-page driver only.
   */
  async colors(): Promise<BrandColors> {
    const shell = globalThis.document?.querySelector('[data-test-kiln-shell]')
    if (!shell) throw new Error('The page has no Kiln shell')
    const fill = (element: Element | null) =>
      element ? globalThis.getComputedStyle(element).backgroundColor : ''
    return {
      bar: fill(shell.querySelector('[data-test-kiln-bar]')),
      canvas: fill(shell),
      primary: fill(shell.querySelector('.jn-button-variant-default')),
    }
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

  /** True when the shell has the Workbench footer (FR-21). The desktop app has none. */
  async hasFooter(): Promise<boolean> {
    return (await this.elementBy(role('contentinfo')).count()) > 0
  }

  /** The title of the page. */
  async title(): Promise<string> {
    return (await this.elementBy(testId('kiln-title')).text()).trim()
  }
}

/** The Ember Workbench footer at the end of the page (FR-21). */
@Harness({ host: role('contentinfo') })
export class WorkbenchFooterHarness extends ComponentHarness {
  /** The text of each link, in order: the entry of the site, its links, then the family. */
  async links(): Promise<string[]> {
    return (await this.elementBy(role('link')).texts()).map(text =>
      text.replace(/\s+/g, ' ').trim(),
    )
  }

  /** The entry of the site: the first link, with the gem and the name. */
  async entry(): Promise<string> {
    return (await this.links())[0] ?? ''
  }
}
