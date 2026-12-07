// The typed readers and writers of a team document (Kiln Tracker WI-11). They use only the
// DocEngine interface of Dovetail, so a change of the engine is a setting (DEC-12).
import type { DocHandle, JsonValue } from '@dovetail-ts/crdt'
import { DEFAULT_SCALE, displayKey, type EstimateInput } from '@kiln/tracker'
import {
  ActorKind,
  DocProblem,
  Priority,
  RelationKind,
  type IssueColumn,
  type IssueDimension,
  type ViewLayout,
} from './enums.ts'
import { rankBetween } from './rank.ts'
import {
  checkChange,
  DEFAULT_WORKFLOW,
  EventValue,
  FIELDS,
  MAPS,
  readEstimate,
  readOr,
  readScale,
  readWorkflow,
  RelationValue,
  SERVER_ACTOR,
  workflowWire,
  type Actor,
  type Change,
  type IssueField,
  type MapName,
  type Refusal,
  type ViewFiltersWire,
  type WorkflowState,
} from './schema.ts'

/** Who writes, when, and the origin of the write for the undo of that person (FR-31). */
export interface Author {
  actor: Actor
  at: number
  origin?: unknown
}

/** The origin of the history entries: no undo scope tracks it, so an undo keeps the history. */
export const HISTORY_ORIGIN = 'kiln:history'
/** The origin of the writes of the server: keys and aliases. */
export const SERVER_ORIGIN = 'kiln:server'

const SERVER: Author = {
  actor: SERVER_ACTOR,
  at: 0,
  origin: SERVER_ORIGIN,
}

/** The document refuses a write. Nothing of the write is in the document. */
export class DocRefused extends Error {
  constructor(readonly problems: Refusal[]) {
    super(problems.map(p => `${p.map}/${p.key}: ${p.problem.word}`).join(' '))
    this.name = 'DocRefused'
  }
}

export interface Team {
  /** The key that the server gave, for example KLN. Null until then. */
  key: string | null
  name: string
  scale: readonly number[]
  workflow: readonly WorkflowState[]
}

export interface Issue {
  id: string
  /** The key that the server gave at the first sync (FR-37). Null until then. */
  key: string | null
  title: string
  state: string
  priority: Priority
  estimate: EstimateInput
  assignee: string | null
  labels: readonly string[]
  parent: string | null
  project: string | null
  cycle: string | null
  due: string | null
  flag: string | null
  /** The plan and the work item of an imported issue (FR-14), or null. */
  import: string | null
  rank: string
  createdAt: number
  createdBy: string
}

export interface Relation {
  from: string
  kind: RelationKind
  to: string
  by: string
  at: number
}

export interface StateChange {
  issue: string
  /** The key of the entry in the map `events`, after the ID of the issue. */
  event: string
  from: string | null
  to: string
  at: number
  actor: Actor
}

export interface NewIssue {
  /** The ID of the issue. The default is a new UUID. */
  id?: string
  title: string
  state?: string
  priority?: Priority
  estimate?: EstimateInput
  /** The issue goes after this issue. */
  after?: string
  /** The issue goes before this issue. With neither, it goes at the end. */
  before?: string
}

/** A saved view to write (FR-21). With `id`, the write changes that view. */
export interface SavedViewInput {
  id?: string
  name: string
  /** The login of the person of the view, or null for a view of the team. */
  owner: string | null
  layout: ViewLayout
  group: IssueDimension
  /** The swimlanes of the board, or null for none. */
  swimlanes: IssueDimension | null
  columns: readonly IssueColumn[]
  filters: ViewFiltersWire
}

type Write = [map: MapName, key: string, value: JsonValue | undefined, origin: unknown]

/** The field defaults of an issue that has no value for them. */
const DEFAULTS = {
  priority: Priority.None,
  estimate: { min: null, median: null, max: null },
  assignee: null,
  labels: [],
  parent: null,
  project: null,
  cycle: null,
  due: null,
  flag: null,
  import: null,
  key: null,
}

const REQUIRED = ['title', 'state', 'rank', 'createdAt', 'createdBy'] as const

export class TeamDoc {
  constructor(readonly doc: DocHandle) {}

  /* The readers ---------------------------------------------------------------------------- */

  team(): Team {
    const team = this.doc.map('team')
    const key = team.get('key')
    const name = team.get('name')
    return {
      key: typeof key === 'string' ? key : null,
      name: typeof name === 'string' ? name : '',
      scale: readScale(team.get('scale')),
      workflow: readWorkflow(team.get('workflow')) ?? DEFAULT_WORKFLOW,
    }
  }

  /**
   * The issues, by rank, then by ID. Kiln drops each entry that it cannot read, and counts it in
   * `dropped`. An issue with no title, state, rank or creation is not in the list.
   */
  issues(): { issues: Issue[]; dropped: number } {
    const fields = new Map<string, Partial<Issue>>()
    let dropped = 0
    for (const [key, raw] of this.doc.map('issues').entries()) {
      const [id = '', field = ''] = key.split('/')
      if (!(Object.hasOwn(FIELDS, field) && FIELDS[field as IssueField](raw))) {
        dropped++
        continue
      }
      const issue: Record<string, unknown> = fields.get(id) ?? { id }
      issue[field] =
        field === 'priority'
          ? Priority.valueFor(raw as string)
          : field === 'estimate'
            ? readEstimate(raw)
            : raw
      fields.set(id, issue)
    }
    const issues = [...fields.values()]
      .filter(issue => REQUIRED.every(field => field in issue))
      .map(issue => ({ ...DEFAULTS, ...issue }) as Issue)
      .sort((a, b) => (a.rank === b.rank ? (a.id < b.id ? -1 : 1) : a.rank < b.rank ? -1 : 1))
    return { issues, dropped }
  }

  issue(id: string): Issue | null {
    return this.issues().issues.find(issue => issue.id === id) ?? null
  }

  /** The old keys of each issue, by issue ID, in the order of the keys (FR-37). */
  aliases(): Map<string, string[]> {
    const byIssue = new Map<string, string[]>()
    for (const [alias, id] of [...this.doc.map('aliases').entries()].sort(([a], [b]) =>
      a < b ? -1 : 1,
    ))
      if (typeof id === 'string') byIssue.set(id, [...(byIssue.get(id) ?? []), alias])
    return byIssue
  }

  /** The key that Kiln shows: KLN-new for an issue that has not synced (FR-9). */
  displayKey(id: string): string {
    return displayKey(this.issue(id)?.key ?? null, this.team().key ?? 'Issue')
  }

  /** The relations of all issues, or of the issue `id` at one end or the other. */
  relations(id?: string): Relation[] {
    return this.doc
      .map('relations')
      .entries()
      .flatMap(([key, raw]) => {
        const [from = '', kind = '', to = ''] = key.split('/')
        const value = readOr(RelationValue, raw)
        const relationKind = RelationKind.valueFor(kind)
        if (!value || !relationKind) return []
        if (id !== undefined && from !== id && to !== id) return []
        return [{ from, kind: relationKind, to, by: value.by, at: value.at }]
      })
  }

  /** The changes of state of the issue `id`, or of each issue, the oldest first (FR-11). */
  history(id?: string): StateChange[] {
    return this.doc
      .map('events')
      .entries()
      .filter(([key]) => id === undefined || key.startsWith(`${id}/`))
      .flatMap(([key, raw]) => {
        const [issue = '', event = ''] = key.split('/')
        const value = readOr(EventValue, raw)
        const kind = value && ActorKind.valueFor(value.actor.kind)
        if (!value || !kind) return []
        return [
          {
            issue,
            event,
            from: value.from,
            to: value.to,
            at: value.at,
            actor: { kind, id: value.actor.id },
          },
        ]
      })
      .sort((a, b) => a.at - b.at)
  }

  /* The writers of people and agents ------------------------------------------------------- */

  /** A new team with the default scale and workflow (FR-8). The server gives the key. */
  createTeam(input: { name: string }, author: Author): void {
    this.#write(author, [
      ['team', 'name', input.name, author.origin],
      ['team', 'scale', [...DEFAULT_SCALE], author.origin],
      ['team', 'workflow', workflowWire(DEFAULT_WORKFLOW), author.origin],
    ])
  }

  /** A new issue in Triage, or in `state`. Gives its ID. */
  createIssue(input: NewIssue, author: Author): string {
    const id = input.id ?? crypto.randomUUID()
    const rankOf = (other?: string) => (other ? (this.issue(other)?.rank ?? null) : null)
    const last = this.issues().issues.at(-1)?.rank ?? null
    const rank =
      input.after || input.before
        ? rankBetween(rankOf(input.after), rankOf(input.before))
        : rankBetween(last, null)
    const field = (name: string, value: JsonValue): Write => [
      'issues',
      `${id}/${name}`,
      value,
      author.origin,
    ]
    const writes: Write[] = [
      field('title', input.title),
      field('priority', (input.priority ?? Priority.None).value),
      field('rank', rank),
      field('createdAt', author.at),
      field('createdBy', author.actor.id),
    ]
    if (input.estimate) writes.push(field('estimate', estimateWire(input.estimate)))
    // The state goes last: the check of the state on the server reads the estimate.
    writes.push(field('state', input.state ?? DEFAULT_WORKFLOW[0]!.id))
    this.#write(author, writes)
    return id
  }

  /** Sets one field of an issue. A change of state goes through `move`. */
  set(id: string, field: Exclude<IssueField, 'key'>, value: JsonValue, author: Author): void {
    if (field === 'state') return this.move(id, value as string, author)
    this.#write(author, [['issues', `${id}/${field}`, value, author.origin]])
  }

  /**
   * Moves an issue to a state of the workflow, and records the change in the history (FR-11).
   * The history entry has its own origin, so an undo of the move keeps it.
   */
  move(id: string, state: string, author: Author): void {
    const from = this.doc.map('issues').get(`${id}/state`)
    this.#write(author, [
      [
        'events',
        `${id}/${crypto.randomUUID()}`,
        {
          from: typeof from === 'string' ? from : null,
          to: state,
          at: author.at,
          actor: { kind: author.actor.kind.value, id: author.actor.id },
        },
        HISTORY_ORIGIN,
      ],
      ['issues', `${id}/state`, state, author.origin],
    ])
  }

  relate(from: string, kind: RelationKind, to: string, author: Author): void {
    this.#write(author, [
      [
        'relations',
        `${from}/${kind.value}/${to}`,
        { by: author.actor.id, at: author.at },
        author.origin,
      ],
    ])
  }

  unrelate(from: string, kind: RelationKind, to: string, author: Author): void {
    this.#write(author, [['relations', `${from}/${kind.value}/${to}`, undefined, author.origin]])
  }

  /**
   * Deletes each field of an issue and each of its relations. Its changes of state stay in the
   * history (FR-11). The key stays: only the server writes it, and a number is never used again.
   */
  deleteIssue(id: string, author: Author): void {
    const fields = this.doc
      .map('issues')
      .entries()
      .filter(([key]) => key.startsWith(`${id}/`) && key !== `${id}/key`)
      .map(([key]): Write => ['issues', key, undefined, author.origin])
    const relations = this.doc
      .map('relations')
      .entries()
      .filter(([key]) => key.startsWith(`${id}/`) || key.endsWith(`/${id}`))
      .map(([key]): Write => ['relations', key, undefined, author.origin])
    this.#write(author, [...relations, ...fields])
  }

  /** Saves a view of the person or of the team (FR-21). Gives its ID. */
  saveView(input: SavedViewInput, author: Author): string {
    const id = input.id ?? crypto.randomUUID()
    const view = {
      name: input.name.trim(),
      owner: input.owner,
      layout: input.layout.value,
      group: input.group.value,
      swimlanes: input.swimlanes?.value ?? null,
      columns: input.columns.map(column => column.value),
      filters: Object.fromEntries(
        Object.entries(input.filters).map(([name, values]) => [name, [...values]]),
      ),
      by: author.actor.id,
      at: author.at,
    }
    this.#write(author, [['views', id, view, author.origin]])
    return id
  }

  deleteView(id: string, author: Author): void {
    this.#write(author, [['views', id, undefined, author.origin]])
  }

  /* The writers of the server (FR-37) ------------------------------------------------------ */

  giveTeamKey(key: string): void {
    this.#write(SERVER, [['team', 'key', key, SERVER_ORIGIN]])
  }

  giveKey(id: string, key: string): void {
    this.#write(SERVER, [['issues', `${id}/key`, key, SERVER_ORIGIN]])
  }

  addAlias(alias: string, id: string): void {
    this.#write(SERVER, [['aliases', alias, id, SERVER_ORIGIN]])
  }

  /**
   * Checks each write with the checks of the server, then writes them in order. DocHandle has
   * no transaction over two maps, so each write is its own update.
   */
  #write(author: Author, writes: Write[]): void {
    const pending = new Map(writes.map(([map, key, value]) => [`${map}\0${key}`, value]))
    const view = (map: MapName, key: string) => {
      const id = `${map}\0${key}`
      return pending.has(id) ? pending.get(id) : this.doc.map(map).get(key)
    }
    const problems = checkAll(
      writes.map(([map, key, after]) => ({ map, key, before: this.doc.map(map).get(key), after })),
      view,
      author.actor,
    )
    if (problems.length > 0) throw new DocRefused(problems)
    for (const [map, key, value, origin] of writes) {
      if (value === undefined) this.doc.map(map).delete(key, origin)
      else this.doc.map(map).set(key, value, origin)
    }
  }
}

const estimateWire = (estimate: EstimateInput): JsonValue => ({
  min: estimate.min ?? null,
  median: estimate.median ?? null,
  max: estimate.max ?? null,
})

function checkAll(
  changes: Change[],
  view: (map: MapName, key: string) => JsonValue | undefined,
  actor: Actor,
): Refusal[] {
  return changes.flatMap(change => {
    const problem = checkChange(change, view, actor)
    return problem ? [{ problem, map: change.map, key: change.key }] : []
  })
}

/**
 * The problems of a client update to the team document, for `validateUpdate` of the server
 * (WI-12). It applies the update to a copy of `current`, so `current` does not change. No
 * problem: the server stores and relays the update. `actor` is the user of the session, or
 * `SERVER_ACTOR` for the writes of the server only.
 */
export function checkUpdate(current: DocHandle, update: Uint8Array, actor: Actor): Refusal[] {
  const copy = current.engine.load(current.snapshot())
  try {
    const changed = new Map<string, [MapName, string]>()
    for (const map of MAPS)
      copy.map(map).onChange(keys => {
        for (const key of keys) changed.set(`${map}\0${key}`, [map, key])
      })
    try {
      copy.applyUpdate(update)
    } catch {
      return [{ problem: DocProblem.BadValue, map: 'issues', key: '' }]
    }
    const changes = [...changed.values()].map(([map, key]) => ({
      map,
      key,
      before: current.map(map).get(key),
      after: copy.map(map).get(key),
    }))
    return checkAll(changes, (map, key) => copy.map(map).get(key), actor)
  } finally {
    copy.destroy()
  }
}
