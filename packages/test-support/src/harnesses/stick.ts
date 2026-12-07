import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * The plans of the story stick (Kiln Tracker FR-7, `#/stick`): one link for each plan of the
 * knowledge bases of the repos of the list.
 */
@Harness({ host: testId('kiln-stick-plans') })
export class StickPlansHarness extends ComponentHarness {
  /** Each plan, for example "The template is the configuration joegaudet/ember-lattice · 11 work items". */
  async plans(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-stick-plan')).texts()).map(flat)
  }

  /** The text of the page with no plan, or an empty text. */
  async empty(): Promise<string> {
    const empty = this.elementBy(testId('kiln-stick-plans-empty'))
    return (await empty.count()) === 0 ? '' : flat(await empty.text())
  }

  /** Opens the story stick of a plan by its title. */
  async open(title: string): Promise<void> {
    const plans = await this.elementBy(testId('kiln-stick-plan')).filter(async plan =>
      flat(await plan.text()).startsWith(`${title} `),
    )
    if (plans.length !== 1) throw new Error(`There are ${plans.length} plans "${title}"`)
    await plans[0]!.click()
  }
}

/**
 * The story stick of one plan (Kiln Tracker FR-7): the choices of the toolbar, the stats line,
 * the message of a loop, the legend and the panel of the selected bar. The bars are a Lattice
 * timeline: read them with `TimelineHarness` of `@ember-lattice/test-support`.
 */
@Harness({ host: testId('kiln-stick') })
export class StoryStickHarness extends ComponentHarness {
  /** The title of the plan. */
  async plan(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-stick-plan-title')).text())
  }

  /**
   * The selected choice of each group of the toolbar, for example
   * `['One bar at a time in each lane', '2', 'What is left']`. The lanes show only in the lane
   * mode.
   */
  async choices(): Promise<string[]> {
    const selected = await this.elementBy(role('radio')).filter(
      async radio => (await radio.attribute('aria-checked')) === 'true',
    )
    return Promise.all(selected.map(async radio => flat(await radio.text())))
  }

  /** Selects a choice of the toolbar by its name, for example "What is left" or "2". */
  async choose(name: string): Promise<void> {
    await this.elementBy(role('radio', { name })).click()
  }

  /** The label of the lane choice, for example "Lanes of Render", or an empty text. */
  async lanesLabel(): Promise<string> {
    const label = this.elementBy(testId('kiln-stick-lanes-label'))
    return (await label.count()) === 0 ? '' : flat(await label.text())
  }

  /** The parts of the stats line, for example "The medians alone 34 points". */
  async stats(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-stick-stat')).texts()).map(flat)
  }

  /** The message of a loop of blockers, or an empty text. */
  async loop(): Promise<string> {
    const loop = this.elementBy(testId('kiln-stick-loop'))
    return (await loop.count()) === 0 ? '' : flat(await loop.text())
  }

  /** The message of a plan that the stick cannot draw, or an empty text. */
  async notice(): Promise<string> {
    const notice = this.elementBy(testId('kiln-stick-notice'))
    return (await notice.count()) === 0 ? '' : flat(await notice.text())
  }

  /** The names of the legend. */
  async legend(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-stick-key')).texts()).map(flat)
  }

  /** The panel of the selected bar: its title, then each line. */
  async reasons(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-stick-reason')).texts()).map(flat)
  }
}

/**
 * The import of the plan into the team of the user (Kiln Tracker FR-14), on the story stick: the
 * import button, the report of the last import or delete, and the message of a plan that goes
 * to another team.
 */
@Harness({ host: testId('kiln-stick') })
export class PlanImportHarness extends ComponentHarness {
  /** True when the stick shows the import. */
  async present(): Promise<boolean> {
    return (await this.elementBy(testId('kiln-plan-import')).count()) > 0
  }

  /** The text of the import button, for example "Import into KLN". */
  async button(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-plan-import-button')).text())
  }

  /** True when the import button is on. */
  async canImport(): Promise<boolean> {
    return (await this.elementBy(testId('kiln-plan-import-button')).attribute('disabled')) === null
  }

  async import(): Promise<void> {
    await this.elementBy(testId('kiln-plan-import-button')).click()
  }

  /** True when the stick shows Delete the import. */
  async canDelete(): Promise<boolean> {
    return (await this.elementBy(testId('kiln-plan-import-delete')).count()) > 0
  }

  async deleteImport(): Promise<void> {
    await this.elementBy(testId('kiln-plan-import-delete')).click()
  }

  /** Each line of the report of the last import or delete. */
  async report(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-plan-import-line')).texts()).map(flat)
  }

  /** Why Kiln does not import the plan, or an empty text. */
  async message(): Promise<string> {
    const message = this.elementBy(testId('kiln-plan-import-message'))
    return (await message.count()) === 0 ? '' : flat(await message.text())
  }
}
