import { ComponentHarness, Harness, role, testId } from '@harnessed-ts/core'

const flat = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * The probe of FW-7 (`#/fw7`): the readings of the viewport, the events of a resize or a fold,
 * the markers in IndexedDB and in the cache, and the report.
 */
@Harness({ host: testId('kiln-fw7') })
export class Fw7Harness extends ComponentHarness {
  /** The value of one reading, for example `reading('Device pixel ratio')` gives "3". */
  async reading(name: string): Promise<string> {
    return this.#valueOf('kiln-fw7-reading', name)
  }

  /** The events, the newest first, for example "1.5 s: resize, 466 x 678 CSS px, ratio 3". */
  async events(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-fw7-event')).texts()).map(flat)
  }

  /** The marker of one store, "IndexedDB" or "Cache": "No marker", or its time and its age. */
  async marker(store: string): Promise<string> {
    return this.#valueOf('kiln-fw7-marker', store)
  }

  /** The visits of the probe, the newest first. */
  async visits(): Promise<string[]> {
    return (await this.elementBy(testId('kiln-fw7-visit')).texts()).map(flat)
  }

  /** Clicks Write the markers, and waits for the markers to show. */
  async writeMarkers(): Promise<void> {
    await this.elementBy(role('button', { name: 'Write the markers' })).click()
  }

  /** Clicks Copy the report. */
  async copyReport(): Promise<void> {
    await this.elementBy(role('button', { name: 'Copy the report' })).click()
  }

  /** The status after a copy, for example "Copied the report.". */
  async copied(): Promise<string> {
    return flat(await this.elementBy(testId('kiln-fw7-copied')).text())
  }

  async #valueOf(id: string, name: string): Promise<string> {
    const found = await this.elementBy(testId(id)).filter(
      async element => (await element.attribute(`data-test-${id}`)) === name,
    )
    if (found.length !== 1) throw new Error(`The probe has ${found.length} values "${name}"`)
    return flat(await found[0]!.text())
  }
}
