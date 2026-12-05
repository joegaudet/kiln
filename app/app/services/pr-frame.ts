import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { waitForPromise } from '@ember/test-waiters'
import {
  CannotRead,
  diffFiles,
  loadCommitFiles,
  loadJobLog,
  loadPr,
  loadPullFiles,
  loadSinceReview,
  sinceReview,
  type DiffFile,
  type FrameCommit,
  type PrFrame,
} from '@kiln/pr'
import type HostService from 'kiln/services/host'
import type StackListService from 'kiln/services/stack-list'

/** The pull request of the route: `#/pr/<owner>/<repo>/<number>/<tab>` (DEC-22). */
export interface PrRef {
  owner: string
  repo: string
  number: number
}

/** What the frame offers for a pull request that the account cannot read (FR-9). */
export type Offer = { kind: 'account'; login: string } | { kind: 'install'; url: string }

export interface Problem {
  account: string
  offers: Offer[]
}

const sameRef = (a: PrRef | null, b: PrRef | null) =>
  a !== null && b !== null && a.owner === b.owner && a.repo === b.repo && a.number === b.number

const sinceKey = (frame: PrFrame) =>
  `${frame.pr.repo}#${frame.pr.number}@${frame.headOid}:${frame.reviewedOid}`

/** The files of a pull request at its head, or of one commit. */
const filesKey = (frame: PrFrame, commit: FrameCommit | null) =>
  commit === null
    ? `${frame.pr.repo}#${frame.pr.number}@${frame.headOid}`
    : `${frame.pr.repo}@${commit.oid}`

/** The files of a range, or the message of a read that failed. */
export type FilesRead = { files: DiffFile[] } | { error: string }

const refOf = (frame: PrFrame): PrRef => ({
  owner: frame.owner,
  repo: frame.name,
  number: frame.pr.number,
})

/**
 * The pull request of the PR frame (FR-9): one query for each pull request and account (NFR-6).
 * A change of tab reads nothing. While the frame reads another pull request, it keeps the last
 * one and is busy. The list gives the restack signal and the head branches, when it has them.
 */
export default class PrFrameService extends Service {
  @service declare host: HostService
  @service('stack-list') declare stackList: StackListService

  /** The pull request that the route asks for. */
  @tracked ref: PrRef | null = null
  /** The last pull request that Kiln read. It can be another one while Kiln reads. */
  @tracked frame: PrFrame | null = null
  /** The account cannot read the pull request of the route. */
  @tracked problem: Problem | null = null
  /** The message of a read that failed for another reason. */
  @tracked error: string | null = null
  @tracked reading = 0

  /** The commits since the last review of the viewer, by pull request and head (FR-11). */
  @tracked since: Map<string, string[]> = new Map()
  /** The last lines of the log of each job that Kiln read, or the message of a failed read. */
  @tracked logs: Map<number, { lines: string[] } | { error: string }> = new Map()
  /** The files of each range that Kiln read (FR-12): the pull request, or one commit. */
  @tracked files: Map<string, FilesRead> = new Map()

  #account: string | null = null
  #comparing = new Set<string>()
  #reading = new Set<number>()
  #readingFiles = new Set<string>()

  get busy(): boolean {
    return this.reading > 0
  }

  /** True when the frame shows the pull request of the route. */
  get current(): boolean {
    return this.frame !== null && sameRef(refOf(this.frame), this.ref)
  }

  /** Shows a pull request. It reads it only when the frame does not have it for this account. */
  open(ref: PrRef): Promise<void> {
    this.ref = ref
    if (this.current && this.#account === this.host.account && this.problem === null)
      return Promise.resolve()
    return waitForPromise(this.#read(ref, this.host.account))
  }

  async #read(ref: PrRef, account: string | null): Promise<void> {
    const repo = `${ref.owner}/${ref.repo}`
    const fromList = this.stackList.memberOf(repo, ref.number)
    this.reading++
    try {
      const { frame } = await loadPr(this.host.graphql, repo, ref.number, {
        heads: this.stackList.headsOf(repo),
        behindBy: fromList?.member.pr.behindBy ?? null,
      })
      if (!sameRef(ref, this.ref) || account !== this.host.account) return
      this.frame = frame
      this.#account = account
      this.problem = null
      this.error = null
      void this.stackList.ensureLinks(repo)
    } catch (error) {
      if (!sameRef(ref, this.ref) || account !== this.host.account) return
      this.frame = null
      if (error instanceof CannotRead) this.problem = await this.#problem(account ?? '')
      else this.error = error instanceof Error ? error.message : String(error)
    } finally {
      this.reading--
    }
  }

  /**
   * The desktop offers the other accounts of gh and of the app. The PWA has one account, and it
   * sees only the repos of the Kiln GitHub App: it links the page where the user installs it.
   */
  async #problem(account: string): Promise<Problem> {
    const others: Offer[] = this.host.accounts
      .filter(other => other.login !== account)
      .map(other => ({ kind: 'account', login: other.login }))
    const url = await this.host.installUrl()
    return { account, offers: url === null ? others : [...others, { kind: 'install', url }] }
  }

  /**
   * The commits of the frame since the last review of the viewer, or null while Kiln compares
   * the patches of a restacked pull request (DEC-21). With no review, none.
   */
  sinceOf(frame: PrFrame): string[] | null {
    const since = sinceReview(frame)
    if (since.state === 'none') return []
    if (since.state === 'known') return since.oids
    return this.since.get(sinceKey(frame)) ?? null
  }

  /** Compares the patches of the commits, when a force push took out the reviewed commit. */
  compare = (frame: PrFrame): void => {
    const key = sinceKey(frame)
    if (sinceReview(frame).state !== 'patch-ids' || this.since.has(key) || this.#comparing.has(key))
      return
    this.#comparing.add(key)
    void waitForPromise(
      loadSinceReview(this.host.graphql, this.host.rest, frame)
        .then(oids => {
          this.since = new Map(this.since).set(key, oids)
        })
        // A failed compare shows no line: the commits stay in their order.
        .catch(() => {
          this.since = new Map(this.since).set(key, [])
        })
        .finally(() => this.#comparing.delete(key)),
    )
  }

  /** Reads the end of the log of a job, one time (FR-11). Only the desktop can (`jobLogs`). */
  readLog = (repo: string, jobId: number): void => {
    if (this.logs.has(jobId) || this.#reading.has(jobId)) return
    this.#reading.add(jobId)
    void waitForPromise(
      loadJobLog(this.host.rest, repo, jobId)
        .then(lines => ({ lines }))
        .catch((error: unknown) => ({
          error: error instanceof Error ? error.message : String(error),
        }))
        .then(log => {
          this.logs = new Map(this.logs).set(jobId, log)
          this.#reading.delete(jobId)
        }),
    )
  }

  /** The files of the range: all the changes, or one commit. Undefined until Kiln reads them. */
  filesOf(frame: PrFrame, commit: FrameCommit | null): FilesRead | undefined {
    return this.files.get(filesKey(frame, commit))
  }

  /**
   * Reads the files of the range with their patches, one time for each head (FR-12). The files
   * of a pull request come from pulls/list-files, and those of a commit from repos/get-commit.
   */
  readFiles = (frame: PrFrame, commit: FrameCommit | null): void => {
    const key = filesKey(frame, commit)
    if (this.files.has(key) || this.#readingFiles.has(key)) return
    this.#readingFiles.add(key)
    const read =
      commit === null
        ? loadPullFiles(this.host.rest, frame.pr.repo, frame.pr.number)
        : loadCommitFiles(this.host.rest, frame.pr.repo, commit.oid)
    void waitForPromise(
      read
        .then((entries): FilesRead => ({ files: diffFiles(entries) }))
        .catch((error: unknown): FilesRead => ({
          error: error instanceof Error ? error.message : String(error),
        }))
        .then(files => {
          this.files = new Map(this.files).set(key, files)
          this.#readingFiles.delete(key)
        }),
    )
  }

  /** Reads the files of a range again, after a read that failed. */
  retryFiles = (frame: PrFrame, commit: FrameCommit | null): void => {
    const files = new Map(this.files)
    files.delete(filesKey(frame, commit))
    this.files = files
    this.readFiles(frame, commit)
  }

  /** No pull request: after a sign-out, the frame of the old account goes. */
  clear(): void {
    this.ref = null
    this.frame = null
    this.problem = null
    this.error = null
    this.#account = null
    this.since = new Map()
    this.logs = new Map()
    this.files = new Map()
  }
}

declare module '@ember/service' {
  interface Registry {
    'pr-frame': PrFrameService
  }
}
