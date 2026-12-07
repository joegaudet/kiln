import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import type { OperateAnswer } from '@kiln/flags/operate'
import type HostService from 'kiln/services/host'

/** What Operate shows. */
export type OperateState = 'loading' | 'ready' | 'owners-only' | 'no-server' | 'failed'

/** The controls of a Benchdog rollout (POST /operate/flags/{key}/{control}). */
export type OperateControl = 'step' | 'halt' | 'restart'

/**
 * Operate (Kiln Tracker FR-3, WI-6): the answer of GET /operate of the Kiln server, and the
 * controls of a Benchdog rollout. The server checks that the user is an owner; a 403 shows
 * "Owners only" and no flag.
 */
export default class OperateService extends Service {
  @service declare host: HostService

  @tracked state: OperateState = 'loading'
  @tracked answer: OperateAnswer | null = null
  /** The error of the last control, such as "The rollout of a.b is at 100%". */
  @tracked error: string | null = null
  /** True while a control runs. */
  @tracked busy = false

  load = async (environment?: string): Promise<void> => {
    const query = environment ? `?env=${encodeURIComponent(environment)}` : ''
    await this.#take('GET', `/operate${query}`)
  }

  run = async (key: string, control: OperateControl): Promise<void> => {
    const environment = this.answer?.environment
    const query = environment ? `?env=${encodeURIComponent(environment)}` : ''
    this.busy = true
    try {
      await this.#take('POST', `/operate/flags/${encodeURIComponent(key)}/${control}${query}`)
    } finally {
      this.busy = false
    }
  }

  async #take(method: 'GET' | 'POST', path: string): Promise<void> {
    const server = this.host.host?.kilnServer
    this.error = null
    if (!server) {
      this.state = 'no-server'
      return
    }
    try {
      const { status, body } = await server.request(method, path)
      if (status === 403 || status === 401) {
        this.answer = null
        this.state = 'owners-only'
      } else if (status === 200) {
        // The reader loads with Operate, so the start of Kiln does not load it (NFR-1).
        const { readOperateAnswer } = await import('@kiln/flags/operate')
        this.answer = readOperateAnswer(body)
        this.state = 'ready'
      } else if (method === 'POST' && this.answer) {
        this.error = (body as { error?: string } | null)?.error ?? `The server answered ${status}`
      } else this.state = 'failed'
    } catch {
      if (method === 'POST' && this.answer) this.error = 'The Kiln server did not answer'
      else this.state = 'failed'
    }
  }
}

declare module '@ember/service' {
  interface Registry {
    operate: OperateService
  }
}
