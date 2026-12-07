import { ChildHarness, ComponentHarness, Harness, testId } from '@harnessed-ts/core'

const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

/** What one group of the Coder insights screen shows (FR-23). */
export interface InsightRowSummary {
  title: string
  /** For example "Check" or "Review guide". */
  kind: string
  /** For example "Open", "Merged" or "Dismissed". */
  state: string
  /** The number of each evidence pull request, for example `['#212', '#219']`. */
  evidence: string[]
  /** The number of the insight pull request, for example "#241", or an empty text. */
  pr: string
  /** The recurrence line, or an empty text. */
  recurrence: string
}

/** One group of the Coder insights screen. */
@Harness({ host: testId('kiln-insight-row') })
export class InsightRowHarness extends ComponentHarness {
  async title(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-insight-title')).text())
  }

  async state(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-insight-state')).text())
  }

  async #optional(id: string): Promise<string> {
    const part = this.elementBy(testId(id))
    return (await part.count()) === 0 ? '' : flat(await part.text())
  }

  async summary(): Promise<InsightRowSummary> {
    return {
      title: await this.title(),
      kind: await this.#optional('kiln-insight-kind'),
      state: await this.state(),
      evidence: (await this.elementBy(testId('kiln-insight-evidence')).texts()).map(flat),
      pr: await this.#optional('kiln-insight-pr'),
      recurrence: await this.#optional('kiln-insight-recurrence'),
    }
  }
}

/**
 * The Coder insights screen of one repo (FR-23 of the ladders and insights PRD): one row for each
 * group, with its live state, and the place of the Run button.
 */
@Harness({ host: testId('kiln-coder-insights') })
export class CoderInsightsHarness extends ComponentHarness {
  @ChildHarness(InsightRowHarness) accessor groups!: InsightRowHarness

  /** The heading, for example "Coder insights of joegaudet/ember-lattice". */
  async title(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-coder-insights-title')).text())
  }

  /** What each group shows, in the order of the screen: open, listed, merged, measured, dismissed. */
  async rows(): Promise<InsightRowSummary[]> {
    const out: InsightRowSummary[] = []
    for (const group of await this.groups.all()) out.push(await group.summary())
    return out
  }

  /** The state of one group, by its title. */
  async stateOf(title: string): Promise<string> {
    for (const group of await this.groups.all())
      if ((await group.title()) === title) return group.state()
    throw new Error(`The screen has no group "${title}"`)
  }

  /** The text in the place of the Run button, or an empty text. */
  async runNote(): Promise<string> {
    const note = this.elementBy(testId('kiln-coder-insights-run-note'))
    return (await note.count()) === 0 ? '' : flat(await note.text())
  }

  /** Why the screen shows no group, or an empty text. */
  async message(): Promise<string> {
    const message = this.elementBy(testId('kiln-coder-insights-message'))
    return (await message.count()) === 0 ? '' : flat(await message.text())
  }
}
