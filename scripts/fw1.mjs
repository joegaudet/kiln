#!/usr/bin/env node
// `node scripts/fw1.mjs --client-id <ID>`: the part of spike FW-1 of the plan that needs a real
// account. Run it on a computer that can reach github.com and api.github.com. It uses the code
// of Kiln itself, so the spike checks the code that ships:
//
// 1. The device flow of desktop/src/device-flow.ts (DEC-25). The script shows a code, and you
//    enter it on GitHub. It records the lives of the user token and of the refresh token.
// 2. What a user token of the app can reach: GET /user/installations and the repos of each
//    installation. With --outside owner/name, a repo where the app is not installed.
// 3. The two lists of WI-1 with loadList of packages/stacks, and the cost in points of each
//    query (rateLimit.cost of the answer). Then the links of the repos of the lists with
//    loadLinks (FR-7): the expression HEAD:<path> must read the default branch.
// 4. The revoke page of the sign-in screen (REVOKE_URL).
// 5. With --server URL, a refresh through the worker, with AppAccounts of the desktop.
//
// The token stays in the memory of this process. The script writes no token, no device code and
// no refresh token. The token expires after its life, or revoke the app on the revoke page.
//
// The REST routes: @octokit/openapi 24.0.0, the description that GitHub publishes.
// https://docs.github.com/rest/apps/installations#list-app-installations-accessible-to-the-user-access-token
// https://docs.github.com/rest/apps/installations#list-repositories-accessible-to-the-user-access-token
// https://docs.github.com/rest/users/users#get-the-authenticated-user
// https://docs.github.com/rest/repos/repos#get-a-repository
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { AppAccounts } from '../desktop/src/app-accounts.ts'
import { pollForToken, requestDeviceCode, sleep } from '../desktop/src/device-flow.ts'
import { createGitHubClient, GitHubError } from '../packages/github/src/index.ts'
import { loadLinks } from '../packages/stacks/src/load-links.ts'
import { loadList } from '../packages/stacks/src/load.ts'

/** The same URL as REVOKE_URL of packages/web/src/sign-in.ts. A test compares them. */
export const REVOKE_URL = 'https://github.com/settings/apps/authorizations'

const OUTSIDE_QUERY = /* GraphQL */ `
  query KilnOutside($owner: String!, $name: String!) {
    repository(owner: $owner, name: $name) {
      id
    }
  }
`

const round = (value, places = 1) => Math.round(value * 10 ** places) / 10 ** places
const messageOf = error => (error instanceof Error ? error.message : String(error))

/** The path of a URL with no query: a redirect to the login page can have a return path. */
const withoutQuery = url => {
  if (url === null) return null
  const parsed = new URL(url)
  return `${parsed.origin}${parsed.pathname}`
}

/**
 * Runs the checks of FW-1 with a real account. `fetch`, `sleep` and `now` are the parts that the
 * test fakes. Each check that fails goes into the report, and the next check runs.
 */
export async function runFw1({ fetch, sleep, now, log, clientId, outside, server }) {
  const flow = { fetch, clientId, now, sleep }
  const code = await requestDeviceCode(flow)
  log(`Open ${code.verificationUri} and enter the code ${code.userCode}.`)
  log('The script waits until you approve the app on GitHub.')
  const token = await pollForToken(flow, code, new AbortController().signal)
  const received = now()
  const hoursLeft = at => (at === null ? null : round((Date.parse(at) - received) / 3_600_000))

  const report = {
    clientId,
    deviceFlow: {
      verificationUri: code.verificationUri,
      interval: code.interval,
      expiresInMinutes: Math.round((Date.parse(code.expiresAt) - received) / 60_000),
    },
    tokens: {
      expiresInHours: hoursLeft(token.expiresAt),
      refreshToken: token.refreshToken !== null,
      refreshTokenExpiresInDays:
        token.refreshTokenExpiresAt === null
          ? null
          : Math.round(hoursLeft(token.refreshTokenExpiresAt) / 24),
    },
    viewer: null,
    installations: [],
    installationsError: null,
    lists: [],
    links: null,
    outside: null,
    revokePage: null,
    refresh: null,
    notChecked: [
      'PKCE: the device flow has no PKCE. The web flow of the PWA needs the deployed worker (FW-8).',
      'The PR frame query: WI-3 writes it, and WI-3 measures its cost.',
    ],
  }
  log(`Signed in. The token lives ${report.tokens.expiresInHours} h.`)

  const github = createGitHubClient({ fetch, token: async () => token.token })
  const { data: user } = await github.rest('GET', '/user')
  report.viewer = user.login

  try {
    const { data } = await github.rest('GET', '/user/installations?per_page=100')
    for (const installation of data.installations) {
      const { data: repos } = await github.rest(
        'GET',
        `/user/installations/${installation.id}/repositories?per_page=100`,
      )
      report.installations.push({
        id: installation.id,
        account: installation.account?.login ?? null,
        repositorySelection: installation.repository_selection,
        permissions: installation.permissions,
        repositories: repos.repositories.map(repo => repo.full_name),
      })
    }
  } catch (error) {
    report.installationsError = messageOf(error)
  }

  /** The GraphQL call of the client, which records the name and the points of each query. */
  const recorded = queries => async (query, variables) => {
    const answer = await github.graphql(query, variables)
    queries.push({
      name: /query (\w+)/.exec(query)?.[1] ?? 'anonymous',
      cost: answer.rateLimit?.cost ?? null,
      remaining: answer.rateLimit?.remaining ?? null,
    })
    return answer
  }

  const repos = new Set()
  for (const kind of ['created', 'review-requests']) {
    const queries = []
    const graphql = recorded(queries)
    try {
      const list = await loadList(graphql, kind)
      for (const group of list.groups) repos.add(group.repo)
      report.lists.push({
        kind,
        queries,
        pullRequests: list.groups.reduce((sum, group) => sum + group.members.length, 0),
        groups: list.groups.length,
        notice: list.notice,
        more: list.more,
        error: null,
      })
    } catch (error) {
      report.lists.push({ kind, queries, error: messageOf(error) })
    }
    log(`The list ${kind}: ${queries.map(q => `${q.name} ${q.cost} points`).join(', ')}`)
  }

  const linkQueries = []
  try {
    const links = await loadLinks(recorded(linkQueries), [...repos])
    report.links = {
      queries: linkQueries,
      repos: [...links].map(([repo, value]) =>
        value.state === 'ok'
          ? {
              repo,
              state: 'ok',
              folder: value.docs.folder,
              issues: Object.keys(value.docs.links.issues).length,
              items: Object.keys(value.docs.links.items).length,
            }
          : value.state === 'error'
            ? { repo, state: 'error', message: value.message }
            : { repo, state: 'none' },
      ),
    }
  } catch (error) {
    report.links = { queries: linkQueries, error: messageOf(error) }
  }
  log(`The links of ${repos.size} repos: ${linkQueries.map(q => `${q.cost} points`).join(', ')}`)

  if (outside !== null) {
    const [owner, name] = outside.split('/')
    const statusOf = error =>
      error instanceof GitHubError ? (error.status ?? error.kind) : 'error'
    let rest = 200
    try {
      await github.rest('GET', `/repos/${owner}/${name}`)
    } catch (error) {
      rest = statusOf(error)
    }
    let graphql = 'found'
    try {
      await github.graphql(OUTSIDE_QUERY, { owner, name })
    } catch (error) {
      graphql = error instanceof GitHubError ? (error.type ?? error.message) : messageOf(error)
    }
    report.outside = { repo: outside, rest, graphql }
  }

  // With no cookie, GitHub sends the revoke page to its login page. A 404 is a wrong URL.
  try {
    const res = await fetch(REVOKE_URL, { redirect: 'manual' })
    report.revokePage = {
      url: REVOKE_URL,
      status: res.status,
      location: withoutQuery(res.headers.get('location')),
    }
  } catch (error) {
    report.revokePage = { url: REVOKE_URL, status: null, location: null, error: messageOf(error) }
  }

  if (server !== null)
    report.refresh = await refreshThrough(server, token, report.viewer, { fetch, now })
  return report
}

/**
 * A refresh with the code of the desktop: AppAccounts keeps the token in memory, and a clock at
 * the expiry of the token makes it refresh through the worker, with the origin kiln://app.
 */
async function refreshThrough(server, token, login, { fetch, now }) {
  if (token.expiresAt === null)
    return { server, newToken: false, error: 'The token has no expiry, so it has no refresh' }
  let shift = 0
  const accounts = new AppAccounts({
    vault: {
      available: async () => false,
      encrypt: async () => new Uint8Array(),
      decrypt: async () => ({ text: '[]', reEncrypt: false }),
    },
    file: { read: async () => null, write: async () => {} },
    fetch,
    server,
    now: () => now() + shift,
    log: () => {},
  })
  await accounts.add(login, token)
  shift = Date.parse(token.expiresAt) - now()
  try {
    const next = await accounts.token(login)
    return { server, newToken: next !== token.token, error: null }
  } catch (error) {
    return { server, newToken: false, error: messageOf(error) }
  }
}

export function readArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      'client-id': { type: 'string' },
      outside: { type: 'string' },
      server: { type: 'string' },
      out: { type: 'string' },
    },
  })
  if (values['client-id'] === undefined)
    throw new Error('Give --client-id: the client ID of the Kiln (dev) app')
  if (values.outside !== undefined && !/^[\w.-]+\/[\w.-]+$/.test(values.outside))
    throw new Error(`--outside must be owner/name, not ${values.outside}`)
  return {
    clientId: values['client-id'],
    outside: values.outside ?? null,
    server: values.server === undefined ? null : values.server.replace(/\/+$/, ''),
    out: values.out ?? null,
  }
}

async function main() {
  const args = readArgs(process.argv.slice(2))
  const report = await runFw1({
    ...args,
    fetch: globalThis.fetch,
    sleep,
    now: () => Date.now(),
    log: line => console.error(line),
  })
  report.ran = new Date().toISOString()
  const text = `${JSON.stringify(report, null, 2)}\n`
  if (args.out === null) console.log(text)
  else writeFileSync(args.out, text)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(error => {
    console.error(messageOf(error))
    process.exitCode = 1
  })
