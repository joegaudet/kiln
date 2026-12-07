import Service from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { waitForPromise } from '@ember/test-waiters'
import { simulateStick, type SpanRange, type StickRequest } from '@kiln/tracker'

/** The range of one request: null while the simulation runs. */
class Entry {
  @tracked range: SpanRange | null = null
}

/** The ranges that the service keeps: the stick goes back to an earlier mode at once. */
const KEEP = 24

const frame = () => new Promise(resolve => requestAnimationFrame(resolve))

/**
 * The range of the span of a plan (Kiln Tracker FR-6), from a Web Worker (NFR-1). The stick
 * shows the medians first, and the range when the worker answers. The same request gives the
 * same range, so the service keeps the answers. With no worker (a browser that refuses it), the
 * simulation runs on the page, after the first draw.
 */
export default class StickRangeService extends Service {
  #entries = new Map<string, Entry>()
  #worker: Worker | null | undefined
  #next = 1
  #waiting = new Map<number, { request: StickRequest; resolve: (range: SpanRange) => void }>()

  /** The range of the request, or null while it runs. A test waits for each run. */
  of(request: StickRequest): SpanRange | null {
    const key = JSON.stringify(request)
    let entry = this.#entries.get(key)
    if (entry === undefined) {
      const made = new Entry()
      entry = made
      this.#entries.set(key, made)
      if (this.#entries.size > KEEP) this.#entries.delete(this.#entries.keys().next().value!)
      void waitForPromise(this.#run(request)).then(range => (made.range = range))
    }
    return entry.range
  }

  override willDestroy(): void {
    this.#worker?.terminate()
    super.willDestroy()
  }

  #run(request: StickRequest): Promise<SpanRange> {
    const worker = this.#start()
    if (worker === null) return frame().then(() => simulateStick(request))
    const id = this.#next++
    return new Promise(resolve => {
      this.#waiting.set(id, { request, resolve })
      worker.postMessage({ id, request })
    })
  }

  /** The worker, made at the first request. Null when the browser refuses it. */
  #start(): Worker | null {
    if (this.#worker !== undefined) return this.#worker
    try {
      const worker = new Worker(new URL('../../workers/stick.ts', import.meta.url), {
        type: 'module',
      })
      worker.onmessage = (event: MessageEvent<{ id: number; range: SpanRange }>) => {
        this.#waiting.get(event.data.id)?.resolve(event.data.range)
        this.#waiting.delete(event.data.id)
      }
      // A worker that does not load: each waiting run and each next run goes on the page.
      worker.onerror = () => {
        worker.terminate()
        this.#worker = null
        for (const { request, resolve } of this.#waiting.values()) resolve(simulateStick(request))
        this.#waiting.clear()
      }
      this.#worker = worker
    } catch {
      this.#worker = null
    }
    return this.#worker
  }
}

declare module '@ember/service' {
  interface Registry {
    'stick-range': StickRangeService
  }
}
