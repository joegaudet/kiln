import { ComponentHarness, Harness, testId } from '@harnessed-ts/core'

const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * The stack page (FR-17 and FR-18 of the ladders and insights PRD): the name of the stack, the
 * four tiles, the pull requests of the stack, and the plan panel with the requirements of the
 * stack from its PRD page.
 */
@Harness({ host: testId('kiln-stack-page') })
export class StackPageHarness extends ComponentHarness {
  /** The name of the stack: the title of its PRD, or "Stack #n". */
  async title(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-stack-title')).text())
  }

  /** The line over the name, for example "Stack #12 · 4 pull requests · base main". */
  async overline(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-stack-overline')).text())
  }

  /** Each tile, its name then its value, for example "Plan 2 work items". */
  async tiles(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-stack-tile')).texts()).map(flat)
  }

  /** The number of each pull request of the stack, top first. */
  async prs(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-pr-number')).texts()).map(flat)
  }

  /** True when the page shows the plan panel. */
  async hasPlanPanel(): Promise<boolean> {
    return (await this.elementBy(testId('kiln-stack-plan')).count()) === 1
  }

  /** Each work item of the plan panel, for example "WI-8 Port the virtualizer tests". */
  async workItems(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-plan-item-title')).texts()).map(flat)
  }

  /**
   * The requirements of one work item of the plan panel: the ID, the title and the text, for
   * example "FR-3 The tests of the virtualizer The tests of the old virtualizer pass".
   */
  async requirementsOf(id: string): Promise<string[]> {
    const reqs = await this.elementBy(testId('kiln-plan-req')).filter(
      async req => (await req.attribute('data-item')) === id,
    )
    const out: string[] = []
    for (const req of reqs) out.push(flat(await req.text()))
    return out
  }

  /** The message of the plan panel when it has no requirements to show, or an empty text. */
  async planMessage(): Promise<string> {
    const message = this.elementBy(testId('kiln-stack-plan-message'))
    return (await message.count()) === 0 ? '' : flat(await message.text())
  }

  /** The count of columns: 2 when the plan panel is next to the stack, 1 when it is below. */
  async columns(): Promise<number> {
    const main = await this.elementBy(testId('kiln-stack-main')).boundingBox()
    const plan = await this.elementBy(testId('kiln-stack-plan')).boundingBox()
    return plan.y >= main.y + main.height - 1 ? 1 : 2
  }
}
