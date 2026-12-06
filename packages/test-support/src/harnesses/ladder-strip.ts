import { ComponentHarness, Harness, testId } from '@harnessed-ts/core'

const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

/** What a ladder strip shows, as one value for one `should`. */
export interface LadderStripSummary {
  /** The count of rung marks. The due round is not a rung. */
  marks: number
  /** The health of the first and the last round, for example "72 → 81". */
  health: string
  /** The mark of the ladder: "Stale", "Restacked", or an empty text. */
  mark: string
  /** True when the strip shows a due round. */
  due: boolean
}

/**
 * The ladder strip of a card (FR-14 and FR-15 of the ladders and insights PRD): one mark for each
 * rung, the health of the first and the last round, and the mark Stale or Restacked.
 */
@Harness({ host: testId('kiln-ladder-strip') })
export class LadderStripHarness extends ComponentHarness {
  /** The count of rung marks. */
  async marks(): Promise<number> {
    return this.elementBy(testId('kiln-rung')).count()
  }

  /** The health of the first and the last round, for example "72 → 81". */
  async health(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-ladder-health')).text())
  }

  /** The mark: "Stale", "Restacked", or an empty text when the strip has no mark. */
  async mark(): Promise<string> {
    const mark = this.elementBy(testId('kiln-ladder-mark'))
    return (await mark.count()) === 0 ? '' : flat(await mark.text())
  }

  /** True when the strip shows a due round (FR-15). */
  async due(): Promise<boolean> {
    return (await this.elementBy(testId('kiln-ladder-due')).count()) > 0
  }

  /** The marks, the health, the mark and the due round, as one value. */
  async summary(): Promise<LadderStripSummary> {
    return {
      marks: await this.marks(),
      health: await this.health(),
      mark: await this.mark(),
      due: await this.due(),
    }
  }
}
