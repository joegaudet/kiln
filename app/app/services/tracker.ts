import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import type { JsonValue, UndoScope } from '@dovetail-ts/crdt'
import type { TeamSource } from '@kiln/host'
import type { EstimateInput } from '@kiln/tracker'
import type * as TrackerDocs from '@kiln/tracker-docs'
import type { Author, IssueField, TeamDoc } from '@kiln/tracker-docs'
import type ClockService from 'kiln/services/clock'

/** The schema of the team document. It loads with the issues, so the start of Kiln does not. */
type Docs = typeof TrackerDocs

/** The state of the sync, as the chip of the issues shows it (FR-12). */
export type SyncState = 'synced' | 'syncing' | 'offline'

/**
 * The team document of the user (Kiln Tracker WI-13): the issues, the writes of the person with
 * undo for that person only (FR-31), the edits that wait to sync (FR-12) and who else has an
 * issue open. Each change of the document, here or from a peer, renders the page again.
 */
export default class TrackerService extends Service {
  @service declare clock: ClockService

  /** A change of the document or of the sync: each read of the page renders again. */
  @tracked revision = 0
  @tracked source: TeamSource | null = null
  /** The issue of the panel. */
  @tracked selected: string | null = null
  /** The words of each edit that waits to sync, for example "the estimate of HAR-62". */
  @tracked waiting: readonly string[] = []
  /** True when the last open of the team failed, for example when GET /teams failed. */
  @tracked unreachable = false
  /** Why the document refused the last write, or null. */
  @tracked error: string | null = null

  team: TeamDoc | null = null
  #docs: Docs | null = null
  #undo: UndoScope | null = null
  /** The origin of the writes of this person: the undo scope tracks only it (FR-31). */
  readonly #origin = Symbol('kiln:person')
  #stops: (() => void)[] = []

  /** Reads the document of this source, and stops the one before. */
  async use(source: TeamSource): Promise<void> {
    const docs = (this.#docs ??= await import('@kiln/tracker-docs'))
    this.#stop()
    this.source = source
    this.team = new docs.TeamDoc(source.handle)
    this.#undo = source.handle.undoScope?.(this.#origin) ?? null
    const bump = () => this.revision++
    this.#stops = [
      ...docs.MAPS.map(map => source.handle.map(map).onChange(bump)),
      source.handle.awareness.onChange(bump),
      source.onChange(() => {
        if (source.synced) this.waiting = []
        bump()
      }),
    ]
    source.handle.awareness.setLocalStateField('user', source.login)
    this.selected = null
    this.waiting = []
    this.error = null
    this.revision++
  }

  get sync(): SyncState {
    void this.revision
    const source = this.source
    if (!source || source.synced) return 'synced'
    return source.online ? 'syncing' : 'offline'
  }

  author(): Author {
    return {
      actor: { kind: this.#docs!.ActorKind.Person, id: this.source?.login ?? '' },
      at: this.clock.clock.now(),
      origin: this.#origin,
    }
  }

  select = (id: string | null): void => {
    this.selected = id
    this.error = null
    this.source?.handle.awareness.setLocalStateField('issue', id)
  }

  /** The logins of the other peers that have the issue `id` open now. */
  peersOn = (id: string): string[] => {
    void this.revision
    const awareness = this.source?.handle.awareness
    if (!awareness) return []
    return [...awareness.getStates()]
      .filter(([client, state]) => client !== awareness.clientId && state['issue'] === id)
      .map(([, state]) => (typeof state['user'] === 'string' ? state['user'] : ''))
      .filter(Boolean)
  }

  /** Sets one field of an issue. False, with `error`, when the document refuses it. */
  setField = (
    id: string,
    field: Exclude<IssueField, 'key'>,
    value: JsonValue,
    words: string,
  ): boolean => this.#write(words, team => team.set(id, field, value, this.author()))

  setEstimate = (id: string, estimate: EstimateInput, words: string): boolean =>
    this.setField(
      id,
      'estimate',
      { min: estimate.min ?? null, median: estimate.median ?? null, max: estimate.max ?? null },
      words,
    )

  move = (id: string, state: string, words: string): boolean =>
    this.#write(words, team => team.move(id, state, this.author()))

  /** Moves an issue to a state and to a place of the board, with one undo step. */
  moveTo = (id: string, state: string, rank: string, words: string): boolean =>
    this.#write(words, team => {
      const author = this.author()
      // The move first: a refused move writes nothing, so the rank stays too.
      team.move(id, state, author)
      team.set(id, 'rank', rank, author)
    })

  /** Takes back the last change of this person only (FR-31). */
  undo = (): boolean => this.#undo?.undo() ?? false

  redo = (): boolean => this.#undo?.redo() ?? false

  #write(words: string, write: (team: TeamDoc) => void): boolean {
    if (!this.team) return false
    try {
      write(this.team)
    } catch (error) {
      if (!(error instanceof this.#docs!.DocRefused)) throw error
      this.error = error.problems[0]?.problem.word ?? error.message
      return false
    }
    this.error = null
    if (this.source && !this.source.synced) this.waiting = [...this.waiting, words]
    return true
  }

  #stop(): void {
    for (const stop of this.#stops.splice(0)) stop()
    this.#undo?.destroy()
    this.#undo = null
  }

  override willDestroy(): void {
    this.#stop()
    super.willDestroy()
  }
}
