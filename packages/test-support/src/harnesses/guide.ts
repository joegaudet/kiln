import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

const joined = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The contents of the Kiln guide (/kiln/guide/): one link for each page, in groups. */
@Harness({ host: testId('kiln-guide-nav') })
export class GuideNavHarness extends ComponentHarness {
  /** The names of the pages, in order. */
  async pages(): Promise<string[]> {
    return (await this.elementBy(role('link')).texts()).map(joined)
  }

  /** The names of the groups of pages, in order, for example "Review". */
  async groups(): Promise<string[]> {
    return (await this.elementBy(role('heading')).texts()).map(joined)
  }

  /** Clicks the page `name`. */
  async open(name: string): Promise<void> {
    await this.elementBy(role('link', { name })).click()
  }
}

/** The bar at the top of the guide: the links to the parts of the Kiln site. */
@Harness({ host: testId('kiln-guide-bar') })
export class GuideBarHarness extends ComponentHarness {
  /** Each link of the bar, as `<text> → <href>`. */
  async links(): Promise<string[]> {
    return this.elementBy(role('link')).map(
      async link => `${joined(await link.text())} → ${(await link.attribute('href')) ?? ''}`,
    )
  }
}

/** The page of the Kiln guide that shows now. */
@Harness({ host: testId('kiln-guide-page') })
export class GuidePageHarness extends ComponentHarness {
  /** The heading of the page. */
  async title(): Promise<string> {
    return joined(await this.elementBy(role('heading', { level: 1 })).text())
  }

  /** The headings of the sections of the page, in order. */
  async sections(): Promise<string[]> {
    return (await this.elementBy(role('heading', { level: 2 })).texts()).map(joined)
  }

  /**
   * The status of a feature that Kiln does not have yet, for example "Planned. …". An empty text
   * on the page of a feature that Kiln has.
   */
  async status(): Promise<string> {
    const status = this.elementBy(testId('kiln-guide-status'))
    return (await status.count()) === 0 ? '' : joined(await status.text())
  }

  /** Each link of the page to another site, as `<text> → <href>`. */
  async linksOut(): Promise<string[]> {
    const links = await this.elementBy(role('link')).map(async link => ({
      text: joined(await link.text()),
      href: (await link.attribute('href')) ?? '',
    }))
    return links.filter(link => /^https?:/.test(link.href)).map(l => `${l.text} → ${l.href}`)
  }
}
