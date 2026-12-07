import { ComponentHarness, Harness, label, role, testId } from '@harnessed-ts/core'

const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * The issues of a team (Kiln Tracker WI-13, `#/issues`): the line over the title, the sync chip,
 * the offline alert, the cards of the team and the groups of the list. Each group is a Lattice
 * listbox, and the board is a Lattice board: read them with `ListHarness.named(env, 'In review',
 * 'listbox')` and `BoardHarness.named(env, 'Board of the issues by state')` of
 * `@ember-lattice/test-support`. Read the panel with `IssuePanelHarness`.
 */
@Harness({ host: testId('kiln-issues') })
export class IssuesHarness extends ComponentHarness {
  /** The line over the title, for example "TEAM HAR · 9 ISSUES · 1 IN TRIAGE". */
  async eyebrow(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-issues-eyebrow')).text())
  }

  async title(): Promise<string> {
    return flat(await this.elementBy(role('heading', { level: 1 })).text())
  }

  /** The text of the page with no team, or an empty text. */
  async empty(): Promise<string> {
    const empty = this.elementBy(testId('kiln-issues-empty'))
    return (await empty.count()) === 0 ? '' : flat(await empty.text())
  }

  /** The sync chip: "Synced", "Syncing" or "Offline · 2 edits wait". */
  async sync(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-issues-sync')).text())
  }

  /** The offline alert, or an empty text. */
  async offline(): Promise<string> {
    const alert = this.elementBy(testId('kiln-issues-offline'))
    return (await alert.count()) === 0 ? '' : flat(await alert.text())
  }

  /** The text of each card of the team at a glance. */
  async glance(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-issues-glance')).texts()).map(flat)
  }

  /** The view now: "List" or "Board". */
  async view(): Promise<string> {
    const pressed = await this.elementBy(role('radio')).filter(
      async radio => (await radio.attribute('aria-checked')) === 'true',
    )
    return pressed[0] ? flat(await pressed[0].text()) : ''
  }

  async chooseView(name: 'List' | 'Board'): Promise<void> {
    await this.elementBy(role('radio', { name })).click()
  }

  /** The title of each group of the list, with its note, for example "Triage 1, with no estimate". */
  async groups(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-issues-group')).texts()).map(flat)
  }

  /** The text of each row of the list, in order: priority, key, title, chip, estimate and assignee. */
  async rows(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-issue-row')).texts()).map(flat)
  }

  /** Opens an issue in the panel: a click on its row or its card. */
  async open(key: string): Promise<void> {
    const rows = await this.elementBy(testId('kiln-issue-row')).filter(async row =>
      flat(await row.text()).includes(` ${key} `),
    )
    if (!rows[0]) throw new Error(`No row of the issue ${key}`)
    await rows[0].click()
  }

  /** Why the document refused the last edit, for example a move to Live, or an empty text. */
  async error(): Promise<string> {
    const error = this.elementBy(testId('kiln-issues-error'))
    return (await error.count()) === 0 ? '' : flat(await error.text())
  }

  /** The line over the board. */
  async boardNote(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-issues-board-note')).text())
  }

  /** Presses Mod+Z (undo) or Mod+Shift+Z (redo) on the page. */
  async undo(): Promise<void> {
    await this.self.press('Control+z')
  }

  async redo(): Promise<void> {
    await this.self.press('Control+Shift+z')
  }
}

/** The issue panel (Kiln Tracker WI-13): the fields, the stages, the effect and the activity. */
@Harness({ host: testId('kiln-issue-panel') })
export class IssuePanelHarness extends ComponentHarness {
  async key(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-issue-key')).text())
  }

  async title(): Promise<string> {
    return flat(await this.elementBy(role('heading', { level: 2 })).text())
  }

  /** The line of the other people on the issue, or an empty text. */
  async presence(): Promise<string> {
    const line = this.elementBy(testId('kiln-issue-presence'))
    return (await line.count()) === 0 ? '' : flat(await line.text())
  }

  /** "Waits to sync" when an edit of this issue waits, or an empty text (FR-12). */
  async waits(): Promise<string> {
    const badge = this.elementBy(testId('kiln-issue-waits'))
    return (await badge.count()) === 0 ? '' : flat(await badge.text())
  }

  /** Each field of the list of the panel as "Name: value", for example "State: In review". */
  async fields(): Promise<string[]> {
    const names = await this.elementBy(testId('kiln-issue-field-name')).texts()
    const values = await this.elementBy(testId('kiln-issue-field-value')).texts()
    return names.map((name, i) => `${flat(name)}: ${flat(values[i] ?? '')}`)
  }

  /** The three estimate fields as "3 / 5 / 13", or an empty text with no fields. */
  async estimate(): Promise<string> {
    const names = ['Minimum', 'Median', 'Maximum']
    if ((await this.elementBy(label('Minimum')).count()) === 0) return ''
    const values = await Promise.all(
      names.map(async name => (await this.elementBy(label(name)).selectedOptions())[0] ?? ''),
    )
    // The empty option has the value '' and the text '–'.
    return values.map(value => flat(value) || '–').join(' / ')
  }

  /** Shows the three fields of an issue with no estimate. */
  async startEstimate(): Promise<void> {
    await this.elementBy(role('button', { name: 'Set an estimate' })).click()
  }

  /** Picks a number in one estimate field. */
  async setEstimate(field: 'Minimum' | 'Median' | 'Maximum', points: number): Promise<void> {
    await this.elementBy(label(field)).selectOption(String(points))
  }

  /** The hint under the estimate. */
  async hint(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-issue-hint')).text())
  }

  /** Why the document refused the last edit, or an empty text. */
  async error(): Promise<string> {
    const error = this.elementBy(testId('kiln-issue-error'))
    return (await error.count()) === 0 ? '' : flat(await error.text())
  }

  /** Each stage with its days and its state, for example "In review 2 days so far (now)". */
  async stages(): Promise<string[]> {
    return this.elementBy(testId('kiln-issue-stage')).map(
      async stage => `${flat(await stage.text())} (${(await stage.attribute('data-state')) ?? ''})`,
    )
  }

  /** Opens the issue of a "Blocked by" or "Blocks" link. */
  async openRelated(key: string): Promise<void> {
    await this.elementBy(role('button', { name: new RegExp(`^${key} `) })).click()
  }

  /** Opens the story stick of the plan of the issue (Tracker WI-16). */
  async openPlan(): Promise<void> {
    await this.elementBy(testId('kiln-issue-plan-link')).click()
  }

  /** The text of the card "Effect on the plan", or an empty text. */
  async effect(): Promise<string> {
    const effect = this.elementBy(testId('kiln-issue-effect'))
    return (await effect.count()) === 0 ? '' : flat(await effect.text())
  }

  /** Each entry of the activity, newest first, for example "2 d ago Agent … moved …". */
  async activity(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-issue-activity')).texts()).map(flat)
  }
}
