// The links query (FR-7): for each repo, the text of .skillsaw/config.json, links.json and
// tree.json on the default branch. skillsaw tree build writes links.json and tree.json into the
// folder of the knowledge base. Each name is a variable, as in the restack query.
// tests/queries.test.ts checks the query against the GitHub schema (FW-1).
// Schema: Repository.object(expression) ("A Git revision expression suitable for rev-parse"),
// and Blob.text and Blob.isTruncated, of @octokit/graphql-schema 16.0.0;
// https://docs.github.com/graphql/reference/objects#repository and #blob.
// HEAD is the default branch of the repo. Spike FW-1 reads it with a real account.
// The query has no connection, so it costs 1 point:
// https://docs.github.com/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api

export interface LinksRepo {
  owner: string
  name: string
  /** The folder of the knowledge base: docs, or the folder that the config gives. */
  folder: string
}

export const CONFIG_PATH = '.skillsaw/config.json'

const BLOB = '... on Blob { text isTruncated }'

export function linksQuery(repos: LinksRepo[]): {
  query: string
  variables: Record<string, string>
} {
  const params: string[] = []
  const fields: string[] = []
  const variables: Record<string, string> = {}
  repos.forEach((repo, i) => {
    params.push(
      `$o${i}: String!, $n${i}: String!, $c${i}: String!, $l${i}: String!, $t${i}: String!`,
    )
    fields.push(
      `r${i}: repository(owner: $o${i}, name: $n${i}) { config: object(expression: $c${i}) { ${BLOB} } links: object(expression: $l${i}) { ${BLOB} } tree: object(expression: $t${i}) { ${BLOB} } }`,
    )
    variables[`o${i}`] = repo.owner
    variables[`n${i}`] = repo.name
    variables[`c${i}`] = `HEAD:${CONFIG_PATH}`
    variables[`l${i}`] = `HEAD:${repo.folder}/links.json`
    variables[`t${i}`] = `HEAD:${repo.folder}/tree.json`
  })
  const signature = params.length === 0 ? '' : `(${params.join(', ')})`
  const query = `query KilnLinks${signature} {\n  rateLimit { cost remaining resetAt }\n  ${fields.join('\n  ')}\n}`
  return { query, variables }
}

/** The text of a file, or null when the file is not there or is not text. */
export type FileText = { text: string; truncated: boolean } | null

export interface LinksFiles {
  config: FileText
  links: FileText
  tree: FileText
}

type Blob = { text?: string | null; isTruncated?: boolean } | null
type LinksData = Record<string, { config: Blob; links: Blob; tree: Blob } | null>

const fileText = (blob: Blob | undefined): FileText =>
  typeof blob?.text === 'string' ? { text: blob.text, truncated: blob.isTruncated === true } : null

/** The files of each repo, in the order of the repos. Null for a repo that GitHub did not give. */
export function readLinks(repos: LinksRepo[], data: LinksData): (LinksFiles | null)[] {
  return repos.map((_repo, i) => {
    const repo = data[`r${i}`]
    if (!repo) return null
    return { config: fileText(repo.config), links: fileText(repo.links), tree: fileText(repo.tree) }
  })
}
