// The page query (FR-18 of the ladders and insights PRD): the text of one page of the knowledge
// base, for example a PRD page, at the head of the default branch. It costs 1 point.
// Spike FW-4 (2026-12-06, a real account): Blob.text gives a page of 265,743 bytes whole, and
// cuts a file of 519,796 bytes at 512,000 bytes with isTruncated true. So a PRD page of 420 KB
// comes back whole, and Kiln reads it with GraphQL. A cut page is not parsed.
import type { FileText } from './links.ts'

export function pageQuery(
  repo: string,
  path: string,
): { query: string; variables: Record<string, string> } {
  const [owner = '', name = ''] = repo.split('/')
  const query = `query KilnPage($owner: String!, $name: String!, $expression: String!) {
  rateLimit { cost remaining resetAt }
  repository(owner: $owner, name: $name) { object(expression: $expression) { ... on Blob { text isTruncated } } }
}`
  return { query, variables: { owner, name, expression: `HEAD:${path}` } }
}

type PageData = {
  repository: { object: { text?: string | null; isTruncated?: boolean } | null } | null
}

/** The text of the page, or null when the repo or the page is not there. */
export function readPage(data: PageData): FileText {
  const blob = data.repository?.object
  return typeof blob?.text === 'string'
    ? { text: blob.text, truncated: blob.isTruncated === true }
    : null
}
