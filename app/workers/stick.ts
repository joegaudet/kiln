// The Web Worker of the story stick (Kiln Tracker NFR-1): it runs the simulation of a plan, so
// the page stays responsive. The stick shows the medians first, and the range when this answers.
// The file is outside app/, so the app does not load it as a module: Vite bundles it from the
// `new Worker(new URL(...))` of services/stick-range.ts.
import { simulateStick, type StickRequest } from '@kiln/tracker'

interface Job {
  id: number
  request: StickRequest
}

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<Job>) => void) | null
  postMessage(message: unknown): void
}

scope.onmessage = event => {
  const { id, request } = event.data
  scope.postMessage({ id, range: simulateStick(request) })
}
