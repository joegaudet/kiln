import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

const joined = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * The notice of the demo of the site (`/kiln/demo/`): what the demo shows, and the links to the
 * app and to the site.
 */
@Harness({ host: testId('kiln-demo') })
export class DemoNoticeHarness extends ComponentHarness {
  /** The title, for example "This is a demo of Kiln". */
  async title(): Promise<string> {
    return joined(await this.elementBy(testId('kiln-demo-title')).text())
  }

  /** The text under the title. */
  async description(): Promise<string> {
    return joined(await this.elementBy(testId('kiln-demo-description')).text())
  }

  /** The URL of Open Kiln: the app, where the user signs in. */
  async appUrl(): Promise<string> {
    return (await this.elementBy(role('link', { name: 'Open Kiln' })).attribute('href')) ?? ''
  }

  /** The URL of About Kiln: the page of the site. */
  async siteUrl(): Promise<string> {
    return (await this.elementBy(role('link', { name: 'About Kiln' })).attribute('href')) ?? ''
  }

  /**
   * True when the title or the text of the notice goes under one of its links. This reads the
   * page: it works only with an in-page driver.
   */
  async textUnderLinks(): Promise<boolean> {
    const notice = globalThis.document?.querySelector('[data-test-kiln-demo]')
    if (!notice) return false
    const texts = [
      ...notice.querySelectorAll('[data-test-kiln-demo-title], [data-test-kiln-demo-description]'),
    ]
    const links = [...notice.querySelectorAll('a')]
    const meet = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    // The rectangles of the lines of text, not of the boxes: a box can be wider than its text.
    const linesOf = (text: Element) => {
      const range = globalThis.document.createRange()
      range.selectNodeContents(text)
      return [...range.getClientRects()]
    }
    return texts.some(text =>
      linesOf(text).some(line => links.some(link => meet(line, link.getBoundingClientRect()))),
    )
  }
}
