import { ember } from '@harnessed-ts/ember'
import { RecordedHarness } from '@kiln/test-support'

/**
 * A value that the test reads outside the page, for a `should` (rebuild WI-4): what a fake
 * recorded, or the URL of the router. The `should` reads again on each try.
 *
 * ```ts
 * await value(() => callsOf(host)).should.eql(['KilnList joegaudet'])
 * await value(currentURL).should.equal('/?view=cards')
 * ```
 */
export function value<T>(read: () => T | Promise<T>): Promise<T> {
  return RecordedHarness.of(ember(), read).value()
}
