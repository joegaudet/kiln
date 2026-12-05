import { ChildHarness, ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

/** The names of the three views of the list (FR-6). */
export type ViewName = 'Tree' | 'Cards' | 'Graph'

/** One pull request of a group, in the Cards and the Graph views. */
@Harness({ host: testId('kiln-pr') })
export class PrItemHarness extends ComponentHarness {
  /** The number, for example "#229". */
  async number(): Promise<string> {
    return (await this.elementBy(testId('kiln-pr-number')).text()).trim()
  }

  /** The words of the four signals: review, checks, restack and state. */
  async signals(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-signal')).texts()).map(t => t.trim())
  }

  /** The words of the signals that show. The phone layout hides a signal with nothing to do. */
  async shownSignals(): Promise<string[]> {
    const shown = await this.elementBy(testId('kiln-signal')).filter(signal => signal.isVisible())
    return Promise.all(shown.map(async signal => (await signal.text()).trim()))
  }

  /**
   * The number of lines of text that the pull request takes: the title, the number and branch,
   * and each row of signals. A line is a top position.
   */
  async lineCount(): Promise<number> {
    const parts = [
      this.elementBy(testId('kiln-pr-title')),
      this.elementBy(testId('kiln-pr-meta')),
      ...(await this.elementBy(testId('kiln-signal')).filter(signal => signal.isVisible())),
    ]
    const tops = await Promise.all(parts.map(async part => (await part.boundingBox()).y))
    // A badge and a word on one line can differ by a few px: a new line is 8 px lower or more.
    const lines: number[] = []
    for (const top of tops.sort((a, b) => a - b))
      if (lines.length === 0 || top - lines[lines.length - 1]! >= 8) lines.push(top)
    return lines.length
  }
}

/** The parts that a group has in each view: its label, its merge line and its pull requests. */
abstract class GroupHarness extends ComponentHarness {
  @ChildHarness(PrItemHarness) accessor prs!: PrItemHarness

  /** The label of the group, for example "Stack #12". */
  async label(): Promise<string> {
    return (await this.elementBy(testId('kiln-group-label')).text()).trim()
  }

  /** The text of the merge line, for example "Ready to merge: #224". */
  async mergeLine(): Promise<string> {
    return (await this.elementBy(testId('kiln-merge-line')).text()).trim()
  }

  /** The numbers of the pull requests, top first, for example `['#231', '#229']`. */
  async numbers(): Promise<string[]> {
    return this.prs.map(pr => pr.number())
  }

  /** The words of the signals of one pull request: review, checks, restack and state. */
  async signals(number: number): Promise<string[]> {
    const found = await this.prs.filter(async pr => (await pr.number()) === `#${number}`)
    if (found.length !== 1)
      throw new Error(`The group has ${found.length} pull requests #${number}`)
    return found[0]!.signals()
  }
}

/** One group in the Cards view. */
@Harness({ host: testId('kiln-stack-card') })
export class StackCardHarness extends GroupHarness {}

/** One group in the Graph view: the lane of its pull requests, and their rows. */
@Harness({ host: testId('kiln-stack-lane') })
export class StackLaneHarness extends GroupHarness {
  /** The number of nodes on the lane. The lane is a drawing, so it is hidden from the reader. */
  async nodeCount(): Promise<number> {
    return this.elementBy(testId('kiln-lane-node')).count()
  }
}

/** The stack list: the view switch, the notice, and the groups in each view (FR-5, FR-6). */
@Harness({ host: testId('kiln-stack-list') })
export class StackListHarness extends ComponentHarness {
  @ChildHarness(StackCardHarness) accessor cards!: StackCardHarness
  @ChildHarness(StackLaneHarness) accessor lanes!: StackLaneHarness
  /** Each pull request of the list, in each view: the Tree has them only in the phone layout. */
  @ChildHarness(PrItemHarness) accessor prs!: PrItemHarness

  /** Selects a view with the switch. */
  async selectView(name: ViewName): Promise<void> {
    await this.elementBy(role('radio', { name })).click()
  }

  /** The view that the switch shows as selected. */
  async selectedView(): Promise<string> {
    const radios = await this.elementBy(role('radio')).filter(
      async radio => (await radio.attribute('aria-checked')) === 'true',
    )
    return radios.length === 1 ? (await radios[0]!.text()).trim() : ''
  }

  /** The layout of the list: `phone` under 600 CSS px (FR-24), else `wide`. */
  async layout(): Promise<string | null> {
    return this.self.attribute('data-layout')
  }

  /**
   * The inner width in CSS px of the Tree view, or 0 when the Tree does not show. The box of the
   * harnessed Query API has the scale of the test container, so this reads the page: it works
   * only with an in-page driver.
   */
  async treeWidth(): Promise<number> {
    return globalThis.document?.querySelector('[data-test-kiln-tree]')?.clientWidth ?? 0
  }

  /** The view that shows now: `tree`, `cards` or `graph`. */
  async shownView(): Promise<string | null> {
    return this.self.attribute('data-view')
  }

  /**
   * The switch item that has the focus, or null. The harnessed Query API has no focus read, so
   * this reads the page: it works only with an in-page driver.
   */
  async focusedView(): Promise<string | null> {
    const active = globalThis.document?.activeElement
    if (!active || active.getAttribute('role') !== 'radio') return null
    if (!active.closest('[data-test-kiln-view-switch]')) return null
    return active.textContent?.trim() ?? null
  }

  /** Reads the list again, with the Refresh button. */
  async refresh(): Promise<void> {
    await this.elementBy(role('button', { name: 'Refresh' })).click()
  }

  /** When Kiln read the list, for example "Updated at 14:02". */
  async updated(): Promise<string> {
    return (await this.elementBy(testId('kiln-list-updated')).text()).replace(/\s+/g, ' ').trim()
  }

  /** The error of the last read, for example "The list did not refresh: Bad credentials". */
  async error(): Promise<string> {
    return (await this.elementBy(testId('kiln-list-error')).text()).replace(/\s+/g, ' ').trim()
  }

  /** The notice above the groups, for example the notice of a list with no stack data. */
  async notice(): Promise<string> {
    return (await this.elementBy(testId('kiln-list-notice')).text()).trim()
  }

  /** The text of an empty list. */
  async emptyText(): Promise<string> {
    return (await this.elementBy(testId('kiln-list-empty')).text()).replace(/\s+/g, ' ').trim()
  }
}
