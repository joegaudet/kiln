// The worker as Vercel functions (DEC-15, ADR-0004). Each file of `api/` passes the request
// to this handler. vercel.json sends /auth/* and /health to `api/`, so a function can see the
// path with the /api prefix; the handler removes it. Spike FW-8 checks this on a real account.
import { railwayPort } from './railway.js'
import { handle, type WorkerDeps } from './routes.js'

export function createHandler(deps: WorkerDeps): (request: Request) => Promise<Response> {
  return request => {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) url.pathname = url.pathname.slice('/api'.length)
    return handle(new Request(url, request), deps)
  }
}

/** The handler with the real fetch, environment, clock and log of the function. */
export const vercelHandler = createHandler({
  fetch: (input, init) => globalThis.fetch(input, init),
  env: process.env,
  now: () => Date.now(),
  log: line => console.log(line),
  railway: railwayPort,
})
