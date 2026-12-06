/** One recorded call of the fake fetch. */
export interface Call {
  url: string
  method: string
  headers: Record<string, string>
  body: string | undefined
  signal: AbortSignal | undefined
}

/**
 * A fetch that records each call and answers from a list, in order. No network. An answer that
 * is a promise waits until the test gives it. As a real fetch does, the call rejects with the
 * reason of its signal when the signal aborts.
 */
export function fakeFetch(...answers: (Response | Error | Promise<Response>)[]) {
  const calls: Call[] = []
  const fetch = async (input: string | URL | Request, init: RequestInit = {}) => {
    const headers: Record<string, string> = {}
    new Headers(init.headers).forEach((value, key) => (headers[key] = value))
    calls.push({
      url: String(input),
      method: init.method ?? 'GET',
      headers,
      body: typeof init.body === 'string' ? init.body : undefined,
      signal: init.signal ?? undefined,
    })
    const answer = answers.shift()
    if (answer === undefined) throw new Error('fakeFetch: no answer left')
    if (answer instanceof Error) throw answer
    const signal = init.signal
    if (!signal) return answer
    signal.throwIfAborted()
    return Promise.race([
      answer,
      new Promise<never>((_, fail) =>
        signal.addEventListener('abort', () => fail(signal.reason), { once: true }),
      ),
    ])
  }
  return { fetch: fetch as typeof globalThis.fetch, calls }
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })
}
