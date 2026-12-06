import { ComponentHarness, Harness, testId, type EnvConfig } from '@harnessed-ts/core'

/**
 * A value that the test reads outside the page: what a fake recorded (the calls of the fake host,
 * the clipboard, the reloads), the URL of the router, or the state of a Joinery harness that has
 * no `should`. Harnessed 0.11 gives `should` only to the methods of a harness, so this harness
 * has one read, `value`, that calls the read of the test. A `should` on it reads again on each
 * try, as a read of the page does. It reads no element, so its host is never looked up.
 */
@Harness({ host: testId('kiln-recorded') })
export class RecordedHarness<T = unknown> extends ComponentHarness {
  /**
   * The read of the test. A public field and not a `#private` one: `should` wraps the harness in
   * a proxy, and the proxy has no private fields.
   */
  reader: () => T | Promise<T> = () => {
    throw new Error('RecordedHarness: give the read with RecordedHarness.of')
  }

  /** A harness that reads `read` in this env. */
  static of<T>(env: EnvConfig, read: () => T | Promise<T>): RecordedHarness<T> {
    const harness = new RecordedHarness<T>(env)
    harness.reader = read
    return harness
  }

  /** The value now. With `should`: `await RecordedHarness.of(env, read).value().should.eql([...])`. */
  async value(): Promise<T> {
    return this.reader()
  }
}
