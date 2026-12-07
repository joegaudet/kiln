import { ChildHarness, ComponentHarness, Harness, testId } from '@harnessed-ts/core'

const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

/** What one work item card of the Plan page shows (FR-19). */
export interface PlanItemSummary {
  /** The ID and the title, for example "WI-8 Port the virtualizer tests". */
  title: string
  /** The number of each pull request of the work item, for example `['#226', '#229']`. */
  prs: string[]
  /** The count of ladder strips: one for each pull request with a polish round. */
  ladders: number
}

/** One work item card of the Plan page. */
@Harness({ host: testId('kiln-plan-page-item') })
export class PlanItemHarness extends ComponentHarness {
  async title(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-plan-page-item-title')).text())
  }

  async prs(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-pr-number')).texts()).map(flat)
  }

  async ladders(): Promise<number> {
    return this.elementBy(testId('kiln-ladder-strip')).count()
  }

  /** The text that shows when the work item has no pull request, or an empty text. */
  async empty(): Promise<string> {
    const empty = this.elementBy(testId('kiln-plan-page-no-pr'))
    return (await empty.count()) === 0 ? '' : flat(await empty.text())
  }

  /** Opens the first pull request of the work item in the PR frame. */
  async openPr(): Promise<void> {
    await this.elementBy(testId('kiln-pr-title')).first().click()
  }

  async summary(): Promise<PlanItemSummary> {
    return { title: await this.title(), prs: await this.prs(), ladders: await this.ladders() }
  }
}

/**
 * The Plan page (FR-19 of the ladders and insights PRD): one plan with its work items, the pull
 * requests of each work item and their polish ladders.
 */
@Harness({ host: testId('kiln-plan-page') })
export class PlanPageHarness extends ComponentHarness {
  @ChildHarness(PlanItemHarness) accessor cards!: PlanItemHarness

  /** The title of the plan. */
  async title(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-plan-page-title')).text())
  }

  /** What each work item card shows, in plan order. */
  async items(): Promise<PlanItemSummary[]> {
    const out: PlanItemSummary[] = []
    for (const card of await this.cards.all()) out.push(await card.summary())
    return out
  }

  /** The card of one work item, by its ID. */
  async item(id: string): Promise<PlanItemHarness> {
    for (const card of await this.cards.all())
      if ((await card.title()).startsWith(`${id} `)) return card
    throw new Error(`The Plan page has no work item ${id}`)
  }

  /**
   * Each row of the requirements table: the ID, the title, the work items and the pull
   * requests, for example "FR-3 The tests of the virtualizer WI-8 #229 #226".
   */
  async requirements(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-plan-page-req')).texts()).map(flat)
  }

  /** Each decision of the PRD page, its ID then its title, for example "DEC-2 Port the tests". */
  async decisions(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-plan-page-decision')).texts()).map(flat)
  }

  /** Why the page shows no requirement and no decision from the PRD page, or an empty text. */
  async prdMessage(): Promise<string> {
    const message = this.elementBy(testId('kiln-plan-page-prd-message'))
    return (await message.count()) === 0 ? '' : flat(await message.text())
  }

  /** The message of a plan that Kiln cannot show, or an empty text. */
  async message(): Promise<string> {
    const message = this.elementBy(testId('kiln-plan-page-message'))
    return (await message.count()) === 0 ? '' : flat(await message.text())
  }
}
