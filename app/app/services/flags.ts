import Service from '@ember/service'
import { tracked } from '@glimmer/tracking'
import {
  createClient,
  defineFlags,
  type BooleanKey,
  type BrowserClient,
  type ClientPayload,
} from '@benchdog-ts/client'
import type { Flag } from 'kiln/enums'

/** The flags of Kiln, as Benchdog declares them. Each value of the `Flag` enum is here. */
export const KILN_FLAGS = defineFlags({
  'tracker.story-stick': { type: 'boolean' },
})

type KilnFlags = typeof KILN_FLAGS

const isKilnFlag = (key: string): key is BooleanKey<KilnFlags> => Object.hasOwn(KILN_FLAGS, key)

/** A Benchdog payload with these values, for one moment. */
function payloadOf(values: Readonly<Record<string, boolean>>): ClientPayload {
  return {
    generatedAt: '2026-12-06T00:00:00.000Z',
    flags: Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, { value, variation: null }]),
    ),
  }
}

/**
 * The Benchdog flags of Kiln (Kiln Tracker FR-2), on the Benchdog browser client. WI-9 comes
 * before WI-6 (the Tracker plan records it), so no Kiln server gives a payload yet: the client
 * has a fixed payload, and it never calls the network. Each flag is off in the app, and the demo
 * of the site turns the story stick on (`siteDemo()`). WI-6 gives the client the server and
 * replaces this service with `@benchdog-ts/ember`, when Benchdog accepts Harnessed 0.11.
 */
export default class FlagsService extends Service {
  /** A new payload: each read of a flag renders again. */
  @tracked private revision = 0
  #client: BrowserClient<KilnFlags> = createClient({ flags: KILN_FLAGS, payload: payloadOf({}) })

  /** Uses these values of the flags. A flag that is not in the list is off. */
  use(values: Readonly<Record<string, boolean>>): void {
    this.#client.close()
    this.#client = createClient({ flags: KILN_FLAGS, payload: payloadOf(values) })
    this.revision++
  }

  /** True when the flag is on. */
  on(flag: Flag): boolean {
    void this.revision
    return isKilnFlag(flag.value) && this.#client.enabled(flag.value)
  }
}

declare module '@ember/service' {
  interface Registry {
    flags: FlagsService
  }
}
