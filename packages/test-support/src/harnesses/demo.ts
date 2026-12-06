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
}
