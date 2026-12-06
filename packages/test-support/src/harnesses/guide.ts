import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

const joined = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The contents of the Kiln guide (/kiln/guide/): one link for each page. */
@Harness({ host: testId('kiln-guide-nav') })
export class GuideNavHarness extends ComponentHarness {
  /** The names of the pages, in order. */
  async pages(): Promise<string[]> {
    return (await this.elementBy(role('link')).texts()).map(joined)
  }

  /** Clicks the page `name`. */
  async open(name: string): Promise<void> {
    await this.elementBy(role('link', { name })).click()
  }
}

/** The page of the Kiln guide that shows now: the marketing page or a guide page. */
@Harness({ host: testId('kiln-guide-page') })
export class GuidePageHarness extends ComponentHarness {
  /** The heading of the page. */
  async title(): Promise<string> {
    return joined(await this.elementBy(role('heading', { level: 1 })).text())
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
