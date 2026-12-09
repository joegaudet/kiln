import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { waitForPromise } from '@ember/test-waiters'
import type { RailwayEnvironment, RailwayPort } from '@kiln/host'
import type { PullRequest } from '@kiln/stacks'
import type HostService from 'kiln/services/host'

/**
 * The Railway PR environments of the pull requests in the list. It is off until the user sets a
 * project and a token in the account menu. Only the PWA has the port: the desktop has none yet.
 * The list reads them again with each read of the list. A read that fails shows nothing.
 */
export default class RailwayService extends Service {
  @service declare host: HostService

  @tracked environments: RailwayEnvironment[] = []

  get port(): RailwayPort | null {
    return this.host.host?.railway ?? null
  }

  load = async (): Promise<void> => {
    const port = this.port
    if (port === null) return
    try {
      this.environments = (await waitForPromise(port.environments())) ?? []
    } catch {
      this.environments = []
    }
  }

  /** The environment of a pull request, by its repo and number. */
  /** GitHub names are not case-sensitive, so the repo of Railway and of GitHub can differ in case. */
  environmentOf = (pr: PullRequest): RailwayEnvironment | null => {
    const repo = pr.repo.toLowerCase()
    return (
      this.environments.find(
        env => env.pr.number === pr.number && env.pr.repo?.toLowerCase() === repo,
      ) ?? null
    )
  }

  settings = (): Promise<{ projectId: string } | null> =>
    waitForPromise(this.port?.settings() ?? Promise.resolve(null))

  /** Saves the project and the token, or turns Railway off with null. Then reads again. */
  configure = async (settings: { projectId: string; token: string } | null): Promise<void> => {
    await waitForPromise(this.port!.configure(settings))
    await this.load()
  }
}

declare module '@ember/service' {
  interface Registry {
    railway: RailwayService
  }
}
