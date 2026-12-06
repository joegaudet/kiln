// The links of a pull request to its issue and its plan (FR-7). Kiln finds the issue ID with
// the rules of Linear, then reads it in links.json of the knowledge base of the repo. skillsaw
// tree build writes that file (version 1), next to tree.json.
//
// The magic words are an assumption of the plan: linear.app cannot be read from the build
// machine, so the list is the union of what the search results of FR-7 give. Only the keys of a
// links file count, so a word such as release-2026 never becomes an issue.
import {
  UnreadableAnswer,
  defineValue,
  entries,
  httpsUrl,
  list,
  num,
  one,
  orMissing,
  orNull,
  readValue,
  text,
  type Read,
} from '@kiln/github'
import type { PullRequest } from './model.ts'
import { Gap, IssueSource } from './enums.ts'

export const LINKS_VERSION = 1

export interface LinkedItem {
  title: string
  issue: string | null
  reqs: string[]
  decisions: string[]
  adrs: string[]
  depends: string[]
}

export interface LinkedPage {
  title: string
  kind: string
  path: string
  onePager: string | null
  tracker: { kind: string; url: string } | null
}

/** links.json of a knowledge base, version 1. */
export interface LinksFile {
  version: typeof LINKS_VERSION
  tracker: { kind?: string; space?: string; issueUrl?: string } | null
  issues: Record<string, string[]>
  items: Record<string, LinkedItem>
  pages: Record<string, LinkedPage>
}

/**
 * The value of links.json (rebuild WI-6). Kiln opens each link of the file, so each one is https:
 * an item or a page with another link is left out, and the other links show.
 */
export const LinksFileValue = defineValue<LinksFile>('links-file', {
  version: num(),
  tracker: orNull(
    one(
      defineValue<NonNullable<LinksFile['tracker']>>('links-tracker', {
        kind: orMissing(text()),
        space: orMissing(text()),
        issueUrl: orMissing(httpsUrl()),
      }),
    ),
  ),
  issues: entries(list(text())),
  items: entries(
    one(
      defineValue<LinkedItem>('linked-item', {
        title: text(),
        issue: orNull(httpsUrl()),
        reqs: list(text()),
        decisions: list(text()),
        adrs: list(text()),
        depends: list(text()),
      }),
    ),
  ),
  pages: entries(
    one(
      defineValue<LinkedPage>('linked-page', {
        title: text(),
        kind: text(),
        path: text(),
        onePager: orNull(text()),
        tracker: orNull(
          one(
            defineValue<NonNullable<LinkedPage['tracker']>>('page-tracker', {
              kind: text(),
              url: httpsUrl(),
            }),
          ),
        ),
      }),
    ),
  ),
})

/** The knowledge base of one repo, as Kiln reads it from the default branch. */
export interface RepoDocs {
  /** The folder of links.json and tree.json. */
  folder: string
  links: Read<LinksFile>
  /** The claude.ai link of each published page, by page key. */
  published: Record<string, string>
  /** tracker.pagesUrl of the config, or null. */
  pagesUrl: string | null
}

/** The links of one repo: read, not there, or a read that failed. */
export type RepoLinks =
  { state: 'ok'; docs: RepoDocs } | { state: 'none' } | { state: 'error'; message: string }

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function parseJson(text: string | null): unknown {
  if (text === null) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** Reads links.json. It refuses a file of another version (FR-7). */
export function parseLinks(text: string): Read<LinksFile> {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('links.json is not valid JSON.')
  }
  const version = isObject(value) ? value.version : undefined
  if (version !== LINKS_VERSION)
    throw new Error(
      `links.json has the version ${version === undefined ? 'none' : String(version)}. Kiln reads the version ${LINKS_VERSION}.`,
    )
  try {
    return readValue(LinksFileValue, value).value
  } catch (error) {
    if (error instanceof UnreadableAnswer)
      throw new Error(`Kiln cannot read links.json: ${error.reason}.`, { cause: error })
    throw error
  }
}

/** The kind folders of skillsaw, by kind (KINDS in src/core/kinds.ts of skillsaw). */
const KIND_DIRS: Record<string, string> = {
  adr: 'docs/adr',
  prd: 'docs/prd',
  'one-pager': 'docs/one-pagers',
  walkthrough: 'docs/walkthroughs',
  quality: 'docs/quality',
  'design-review': 'docs/design-reviews',
  triage: 'docs/triage',
}

function commonParent(dirs: string[]): string {
  const parents = dirs.map(d => d.split('/').slice(0, -1))
  const first = parents[0] ?? []
  let n = 0
  while (n < first.length && parents.every(p => p[n] === first[n])) n++
  return first.slice(0, n).join('/')
}

/**
 * The folder of links.json in a repo, from the text of `.skillsaw/config.json` (or null). This is
 * the rule of `docsFolders` in src/core/config.ts of skillsaw: docs.tree, else the common parent
 * of the kind folders, else docs.
 */
export function treeFolder(configText: string | null): string {
  const config = parseJson(configText)
  const docs = isObject(config) && isObject(config.docs) ? config.docs : {}
  const given = (key: string) => (typeof docs[key] === 'string' ? (docs[key] as string) : '')
  if (given('tree')) return given('tree')
  const parent = commonParent(Object.keys(KIND_DIRS).filter(given).map(given))
  const folders = Object.entries(KIND_DIRS).map(([kind, dir]) => {
    if (given(kind)) return given(kind)
    return parent ? `${parent}/${dir.split('/').at(-1)}` : dir
  })
  return commonParent(folders) || 'docs'
}

/** The knowledge base of a repo from the text of its files. */
export function repoDocs(files: {
  folder: string
  links: Read<LinksFile>
  tree: string | null
  config: string | null
}): RepoDocs {
  const tree = parseJson(files.tree)
  const published: Record<string, string> = {}
  if (isObject(tree) && isObject(tree.published))
    for (const [key, entry] of Object.entries(tree.published))
      if (isObject(entry) && typeof entry.url === 'string' && /^https:\/\//.test(entry.url))
        published[key] = entry.url
  const config = parseJson(files.config)
  const pagesUrl =
    isObject(config) && isObject(config.tracker) ? config.tracker.pagesUrl : undefined
  return {
    folder: files.folder,
    links: files.links,
    published,
    pagesUrl: typeof pagesUrl === 'string' && /^https:\/\//.test(pagesUrl) ? pagesUrl : null,
  }
}

/** The URL that opens a page: its claude.ai link, else its path under pagesUrl, else null. */
export function pageUrl(docs: RepoDocs, key: string, anchor?: string): string | null {
  const hash = anchor ? `#${anchor}` : ''
  const published = docs.published[key]
  if (published) return `${published}${hash}`
  const path = docs.links.pages[key]?.path
  if (docs.pagesUrl && path) return `${docs.pagesUrl.replace(/\/$/, '')}/${path}${hash}`
  return null
}

const KEY = /^[A-Z][A-Z0-9_]*$/
const ISSUE_KEY = /^([A-Z][A-Z0-9_]*)-\d+$/

/** The issue keys of the links files: the space of each tracker and the key of each issue. */
export function knownKeys(repos: Iterable<RepoLinks>): Set<string> {
  const keys = new Set<string>()
  for (const repo of repos) {
    if (repo.state !== 'ok') continue
    const space = repo.docs.links.tracker?.space
    if (space && KEY.test(space)) keys.add(space)
    for (const id of Object.keys(repo.docs.links.issues)) {
      const key = ISSUE_KEY.exec(id)?.[1]
      if (key) keys.add(key)
    }
  }
  return keys
}

/** The closing words, then the words that link with no close. */
const MAGIC_WORDS = [
  'close',
  'closes',
  'closed',
  'closing',
  'fix',
  'fixes',
  'fixed',
  'fixing',
  'resolve',
  'resolves',
  'resolved',
  'resolving',
  'complete',
  'completes',
  'completed',
  'completing',
  'implement',
  'implements',
  'implemented',
  'implementing',
  'ref',
  'refs',
  'references',
  'part of',
  'related to',
  'relates to',
  'contributes to',
  'toward',
  'towards',
]

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export interface FoundIssue {
  /** ABC-123, or owner/name#123 for a GitHub issue. */
  id: string
  source: IssueSource
  /** The text that names the issue: the branch, the title, or the words of the description. */
  quote: string
}

/**
 * The issue of a pull request, by the rules of Linear: an ID in the branch name, else in the
 * title, else after a magic word in the description. A GitHub issue counts only after a magic
 * word. Only an ID with a known key counts, and the case does not matter.
 */
export function findIssue(
  pr: Pick<PullRequest, 'repo' | 'head' | 'title' | 'body'>,
  keys: Set<string>,
): FoundIssue | null {
  const alternatives = [...keys].map(escape).join('|')
  if (alternatives) {
    const named = new RegExp(`(?<![A-Za-z0-9])(${alternatives})-(\\d+)(?!\\d)`, 'i')
    for (const [source, text] of [
      [IssueSource.Branch, pr.head],
      [IssueSource.Title, pr.title],
    ] as const) {
      const match = named.exec(text)
      if (match) return { id: `${match[1]!.toUpperCase()}-${match[2]}`, source, quote: text }
    }
  }

  const words = [...MAGIC_WORDS]
    .sort((a, b) => b.length - a.length)
    .map(word => escape(word).replace(/ /g, '\\s+'))
    .join('|')
  const ids = [
    ...(alternatives ? [`(${alternatives})-(\\d+)(?!\\d)`] : []),
    '([A-Za-z0-9_.-]+\\/[A-Za-z0-9_.-]+)?#(\\d+)(?!\\d)',
  ].join('|')
  const magic = new RegExp(`(?<![A-Za-z])(?:${words})\\s*:?\\s*\\[?(?:${ids})`, 'gi')
  for (const match of pr.body.matchAll(magic)) {
    const [quote, key, number, repo, issue] = match
    const id = key ? `${key.toUpperCase()}-${number}` : `${repo ?? pr.repo}#${issue}`
    return { id, source: IssueSource.Description, quote: quote.replace(/\s+/g, ' ') }
  }
  return null
}

export interface PageLink {
  key: string
  title: string
  url: string | null
}

export interface ItemLink {
  /** prd/<dir>#WI-n */
  key: string
  /** WI-n */
  id: string
  title: string
  reqs: string[]
  decisions: string[]
  url: string | null
  prd: PageLink
}

export interface AdrLink extends PageLink {
  /** ADR-0003 */
  label: string
}

export interface PrLinks {
  issue: (FoundIssue & { url: string | null }) | null
  items: ItemLink[]
  adrs: AdrLink[]
  project: { kind: string; url: string } | null
  gap: Gap | null
}

const GITHUB_ISSUE = /^([^/\s]+\/[^/\s#]+)#(\d+)$/

function issueUrl(
  id: string,
  docs: RepoDocs | null,
  items: readonly Read<LinkedItem>[],
): string | null {
  const github = GITHUB_ISSUE.exec(id)
  if (github) return `https://github.com/${github[1]}/issues/${github[2]}`
  const rule = docs?.links.tracker?.issueUrl
  if (rule?.includes('{id}')) return rule.replace('{id}', id)
  return items.map(item => item.issue).find(url => url !== null && /^https:\/\//.test(url)) ?? null
}

function pageLink(docs: RepoDocs, key: string): PageLink {
  return { key, title: docs.links.pages[key]?.title ?? key, url: pageUrl(docs, key) }
}

/** The project or epic of a PRD: its own tracker link, else the one of its one-pager. */
function projectOf(docs: RepoDocs, prd: string): PrLinks['project'] {
  const page = docs.links.pages[prd]
  const onePager = page?.onePager ? docs.links.pages[page.onePager] : undefined
  const tracker = page?.tracker ?? onePager?.tracker ?? null
  return tracker && { kind: tracker.kind, url: tracker.url }
}

/**
 * The chips and the gap mark of a pull request. Null while the links of its repo are not read,
 * or when the read failed: then the row shows no chip.
 */
export function prLinks(
  pr: Pick<PullRequest, 'repo' | 'head' | 'title' | 'body'>,
  repo: RepoLinks | undefined,
  keys: Set<string>,
): PrLinks | null {
  if (repo === undefined || repo.state === 'error') return null
  const found = findIssue(pr, keys)
  if (repo.state === 'none') {
    const issue = found ? { ...found, url: issueUrl(found.id, null, []) } : null
    return { issue, items: [], adrs: [], project: null, gap: Gap.NoKnowledgeBase }
  }
  const { docs } = repo
  if (!found) return { issue: null, items: [], adrs: [], project: null, gap: Gap.NoIssue }

  const keysOfItems = (docs.links.issues[found.id] ?? []).filter(key => docs.links.items[key])
  const linked = keysOfItems.map(key => docs.links.items[key]!)
  const issue = { ...found, url: issueUrl(found.id, docs, linked) }
  if (keysOfItems.length === 0)
    return { issue, items: [], adrs: [], project: null, gap: Gap.NotInPlan }

  const items = keysOfItems.map((key, i): ItemLink => {
    const [prd = '', id = ''] = key.split('#')
    const item = linked[i]!
    return {
      key,
      id,
      title: item.title,
      reqs: [...item.reqs],
      decisions: [...item.decisions],
      url: pageUrl(docs, prd, id),
      prd: pageLink(docs, prd),
    }
  })
  const adrs = [...new Set(linked.flatMap(item => item.adrs))].map(key => ({
    ...pageLink(docs, key),
    label: `ADR-${/^adr\/(\d+)/.exec(key)?.[1] ?? key}`,
  }))
  return { issue, items, adrs, project: projectOf(docs, items[0]!.prd.key), gap: null }
}

export interface PlanLine {
  prd: PageLink
  items: { id: string; url: string | null }[]
  project: PrLinks['project']
}

const itemNumber = (id: string) => Number(/\d+$/.exec(id)?.[0] ?? 0)

/** The plan line of a stack: each PRD of its pull requests, with their work items in order. */
export function planLines(all: (PrLinks | null)[]): PlanLine[] {
  const lines = new Map<string, PlanLine>()
  for (const links of all) {
    for (const item of links?.items ?? []) {
      const line = lines.get(item.prd.key) ?? { prd: item.prd, items: [], project: links!.project }
      if (!line.items.some(i => i.id === item.id)) line.items.push({ id: item.id, url: item.url })
      lines.set(item.prd.key, line)
    }
  }
  for (const line of lines.values()) line.items.sort((a, b) => itemNumber(a.id) - itemNumber(b.id))
  return [...lines.values()]
}

/** The words that say where the issue ID is. */
export function sourceText(issue: FoundIssue): string {
  return issue.source === IssueSource.Description
    ? `${issue.source.text}: "${issue.quote}"`
    : issue.source.text
}

const link = (text: string, url: string | null) => (url ? `[${text}](${url})` : text)

/** The links of a pull request as Markdown: the Copy as Markdown button of the links dialog. */
export function linksMarkdown(
  pr: Pick<PullRequest, 'number' | 'title' | 'repo'>,
  links: PrLinks,
): string {
  const lines = [`### #${pr.number} ${pr.title}`, '']
  if (links.issue)
    lines.push(`- Issue: ${link(links.issue.id, links.issue.url)} (${sourceText(links.issue)})`)
  for (const item of links.items)
    lines.push(
      `- Work item: ${link(`${item.id} ${item.title}`, item.url)} in the PRD ${link(item.prd.title, item.prd.url)}`,
    )
  const reqs = [...new Set(links.items.flatMap(item => item.reqs))]
  if (reqs.length) lines.push(`- Covers: ${reqs.join(', ')}`)
  const decisions = [...new Set(links.items.flatMap(item => item.decisions))]
  if (decisions.length) lines.push(`- Decisions: ${decisions.join(', ')}`)
  if (links.adrs.length)
    lines.push(
      `- ADRs: ${links.adrs.map(adr => link(`${adr.label} ${adr.title}`, adr.url)).join(', ')}`,
    )
  if (links.project)
    lines.push(`- ${links.project.kind === 'epic' ? 'Epic' : 'Project'}: ${links.project.url}`)
  if (links.gap) lines.push(`- ${links.gap.label}`)
  lines.push('')
  return lines.join('\n')
}
