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

  /** The line under the actions: the counts of the PRD and its epic, for example "9 FRs · 3 NFRs · 5 work items · epic HAR-58". */
  async meta(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-plan-page-meta')).text())
  }

  /** The links of the list "On this page", in order. */
  async sections(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-plan-page-section-link')).texts()).map(flat)
  }

  /** The points of each work item card, for example "3 to 13 points, median 5". */
  async points(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-plan-page-item-points')).texts()).map(flat)
  }

  /** The headline of the forecast, for example "What is left lands in 1 to 3 weeks, most likely 1.5.", or an empty text. */
  async forecast(): Promise<string> {
    const title = this.elementBy(testId('kiln-plan-forecast-title'))
    return (await title.count()) === 0 ? '' : flat(await title.text())
  }

  /** The lines under the headline of the forecast: the runs and the times, then the check of the ranges. */
  async forecastNotes(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-plan-forecast-note')).texts()).map(flat)
  }

  /** The marks of the chart of the runs, for example `['P10 13', 'Median 18', 'P90 28']`. */
  async runMarks(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-plan-runs-mark')).texts()).map(flat)
  }

  /** The count of the bars of the chart of the runs. */
  async runBins(): Promise<number> {
    return this.elementBy(testId('kiln-plan-runs-bin')).count()
  }

  /** Each row of the chance to land, for example "Within 2 weeks 71%". */
  async chances(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-plan-chance')).texts()).map(flat)
  }

  /** The item that sets the span most often, in words, or an empty text. */
  async driver(): Promise<string> {
    const driver = this.elementBy(testId('kiln-plan-driver'))
    return (await driver.count()) === 0 ? '' : flat(await driver.text())
  }

  /** The message of a plan that Kiln cannot show, or an empty text. */
  async message(): Promise<string> {
    const message = this.elementBy(testId('kiln-plan-page-message'))
    return (await message.count()) === 0 ? '' : flat(await message.text())
  }
}
