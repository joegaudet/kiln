// The PR environments of a Railway project, for the list of Kiln. The browser cannot call the
// Railway API: it allows only the origin https://railway.com (CORS). So the page asks the worker,
// with the Railway token of the user in the request. The worker keeps no token.
//
// The types are a copy of `PrEnvironment` of @railyard-ts/core (railyard
// packages/core/src/client.ts, joegaudet/railyard#1). Remove the copy after its release.

/** The values of `DeploymentStatus` in the Railway schema. */
export type DeploymentStatus =
  | 'BUILDING'
  | 'CRASHED'
  | 'DEPLOYING'
  | 'FAILED'
  | 'INITIALIZING'
  | 'NEEDS_APPROVAL'
  | 'QUEUED'
  | 'REMOVED'
  | 'REMOVING'
  | 'SKIPPED'
  | 'SLEEPING'
  | 'SUCCESS'
  | 'WAITING'

export interface PrEnvironment {
  id: string
  name: string
  pr: { number: number | null; repo: string | null; title: string | null; branch: string | null }
  status: DeploymentStatus | null
  url: string | null
  services: {
    serviceId: string
    name: string
    deploymentId: string | null
    status: DeploymentStatus | null
    url: string | null
  }[]
}

/** The Railway calls of the worker. Only one fixed query: the worker is not a relay of GraphQL. */
export interface RailwayPort {
  prEnvironments(token: string, projectId: string): Promise<PrEnvironment[]>
}

/** What the worker sends to the page for each PR environment. */
export interface EnvironmentView {
  pr: { number: number | null; repo: string | null; branch: string | null }
  status: DeploymentStatus | null
  url: string | null
  /** The page of the deployment and its logs in the Railway dashboard, or null with no deploy. */
  logsUrl: string | null
}

/**
 * The dashboard page of a deployment: the same formula as `dashboardUrl` of @railyard-ts/core.
 * shortcut: the Railway API docs do not give this URL; update it if Railway changes its routes.
 */
const dashboardUrl = (projectId: string, environmentId: string, serviceId: string, id: string) =>
  `https://railway.com/project/${projectId}/service/${serviceId}?environmentId=${environmentId}&id=${id}`

export function environmentViews(projectId: string, list: PrEnvironment[]): EnvironmentView[] {
  return list.map(env => {
    const deployed = env.services.filter(s => s.deploymentId !== null)
    // The logs of the service that is not live, else of the first service with a deploy.
    const shown = deployed.find(s => s.status !== 'SUCCESS') ?? deployed[0]
    return {
      pr: { number: env.pr.number, repo: env.pr.repo, branch: env.pr.branch },
      status: env.status,
      url: env.url,
      logsUrl: shown ? dashboardUrl(projectId, env.id, shown.serviceId, shown.deploymentId!) : null,
    }
  })
}

/**
 * The Railway port of the worker, for the Node server and the Vercel functions. Until the
 * release of @railyard-ts/core, there is none, and POST /railway/environments answers 501.
 */
// TODO(@railyard-ts/core release, joegaudet/railyard#1): export const railwayPort: RailwayPort = { prEnvironments: (token, projectId) => createClient({ token }).prEnvironments(projectId) }, with import { createClient } from '@railyard-ts/core'
export const railwayPort: RailwayPort | undefined = undefined
