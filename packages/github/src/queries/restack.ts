// The restack query: for each pull request, how many commits its head is behind its base.
// A head that is behind its base needs a restack (FR-5). GraphQL cannot pass a field of one
// node as an argument of another, so this query has one alias for each pull request, and
// each name is a variable. tests/queries.test.ts checks it against the GitHub schema (FW-1).
// Schema: Repository.ref(qualifiedName), Ref.compare(headRef) and Comparison.behindBy of
// @octokit/graphql-schema 16.0.0; https://docs.github.com/graphql/reference/objects#ref

export interface RestackItem {
  /** The key of the answer, for example the node id of the pull request. */
  key: string
  owner: string
  repo: string
  base: string
  head: string
}

export function restackQuery(items: RestackItem[]): {
  query: string
  variables: Record<string, string>
} {
  const params: string[] = []
  const fields: string[] = []
  const variables: Record<string, string> = {}
  items.forEach((item, i) => {
    params.push(`$o${i}: String!, $n${i}: String!, $b${i}: String!, $h${i}: String!`)
    fields.push(
      `p${i}: repository(owner: $o${i}, name: $n${i}) { ref(qualifiedName: $b${i}) { compare(headRef: $h${i}) { behindBy } } }`,
    )
    variables[`o${i}`] = item.owner
    variables[`n${i}`] = item.repo
    variables[`b${i}`] = `refs/heads/${item.base}`
    variables[`h${i}`] = item.head
  })
  const signature = params.length === 0 ? '' : `(${params.join(', ')})`
  const query = `query KilnRestack${signature} {\n  rateLimit { cost remaining resetAt }\n  ${fields.join('\n  ')}\n}`
  return { query, variables }
}

type RestackData = Record<string, { ref: { compare: { behindBy: number } | null } | null } | null>

/** The commits behind for each key, or null when GitHub has no such base branch. */
export function readRestack(items: RestackItem[], data: RestackData): Map<string, number | null> {
  return new Map(items.map((item, i) => [item.key, data[`p${i}`]?.ref?.compare?.behindBy ?? null]))
}
