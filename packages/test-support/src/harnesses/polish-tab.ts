import { ComponentHarness, Harness, testId } from '@harnessed-ts/core'

const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * The Polish tab of the PR frame (FR-16 and FR-24 of the ladders and insights PRD): a vertical tab
 * list of the rounds, newest first, the detail of the selected round, and the Coder insights hint.
 */
@Harness({ host: testId('kiln-polish-tab') })
export class PolishTabHarness extends ComponentHarness {
  /** The name of each round, newest first, for example "Round 2". */
  async rounds(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-round-name')).texts()).map(flat)
  }

  /** The name of the selected round, or an empty text. */
  async selectedRound(): Promise<string> {
    const selected = await this.elementBy(testId('kiln-round')).filter(
      async round => (await round.attribute('aria-selected')) === 'true',
    )
    if (selected.length !== 1) return ''
    return /Round \d+/.exec(flat(await selected[0]!.text()))?.[0] ?? ''
  }

  /** Selects a round by its number. */
  async openRound(round: number): Promise<void> {
    const found = await this.elementBy(testId('kiln-round')).filter(async item =>
      flat(await item.text()).startsWith(`Round ${round} `),
    )
    if (found.length !== 1) throw new Error(`There are ${found.length} rounds ${round}`)
    await found[0]!.click()
  }

  /** The heading of the round detail, for example "Round 2 of 2". */
  async heading(): Promise<string> {
    const heading = this.elementBy(testId('kiln-round-heading'))
    return (await heading.count()) === 0 ? '' : flat(await heading.text())
  }

  /** The health of the round detail, for example "72 → 81". */
  async health(): Promise<string> {
    const health = this.elementBy(testId('kiln-round-health'))
    return (await health.count()) === 0 ? '' : flat(await health.text())
  }

  /**
   * Each finding of the round: the severity, the pass, the state, the text, the place and the
   * link, for example "Nit · code-quality · Fixed The name is short. src/a.ts:12 Show in the diff".
   */
  async findings(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-finding')).texts()).map(flat)
  }

  /** The address of "Show in the diff" of each finding with a file. */
  async diffLinks(): Promise<string[]> {
    const links = this.elementBy(testId('kiln-finding-diff'))
    const out: string[] = []
    for (const link of await links.filter(async () => true))
      out.push((await link.attribute('href')) ?? '')
    return out
  }

  /** Clicks "Show in the diff" of the finding at this index. */
  async showInDiff(index: number): Promise<void> {
    const links = await this.elementBy(testId('kiln-finding-diff')).filter(async () => true)
    const link = links[index]
    if (link === undefined) throw new Error(`There is no finding ${index} with a file`)
    await link.click()
  }

  /** The text of the marker review, when the round detail comes from it, or an empty text. */
  async markerReview(): Promise<string> {
    const review = this.elementBy(testId('kiln-round-review'))
    return (await review.count()) === 0 ? '' : flat(await review.text())
  }

  /** The text when the tab or the round has nothing to show, or an empty text. */
  async empty(): Promise<string> {
    const empty = this.elementBy(testId('kiln-polish-empty'))
    return (await empty.count()) === 0 ? '' : flat(await empty.text())
  }

  /** The address of "Open the report", or null when the round has no https report link. */
  async reportLink(): Promise<string | null> {
    const link = this.elementBy(testId('kiln-round-report'))
    return (await link.count()) === 0 ? null : link.attribute('href')
  }

  /** Clicks "Run a round", which copies the polish-once command of the pull request (FR-27). */
  async runRound(): Promise<void> {
    await this.elementBy(testId('kiln-run-round')).click()
  }

  /** The Coder insights hint (FR-24), or an empty text. */
  async hint(): Promise<string> {
    const hint = this.elementBy(testId('kiln-insight-hint'))
    return (await hint.count()) === 0 ? '' : flat(await hint.text())
  }

  /** The address of the link of the hint, or null. */
  async hintLink(): Promise<string | null> {
    const link = this.elementBy(testId('kiln-insight-hint-link'))
    return (await link.count()) === 0 ? null : link.attribute('href')
  }
}
