import Component from '@glimmer/component'
import { service } from '@ember/service'
import { hash } from '@ember/helper'
import { LinkTo } from '@ember/routing'
import { modifier } from 'ember-modifier'
import { ago, type FrameCommit, type PrFrame } from '@kiln/pr'
import type ClockService from 'kiln/services/clock'
import type PrFrameService from 'kiln/services/pr-frame'
import { prModels } from 'kiln/components/stack-list/text'
import { Tab } from 'kiln/enums'

/** A commit, or the line of the last review above the first commit after it. */
type Row = { kind: 'commit'; commit: FrameCommit } | { kind: 'since' }

const isSince = (row: Row) => row.kind === 'since'
const commitsText = (count: number) => `${count} ${count === 1 ? 'commit' : 'commits'}`
const commitOf = (row: Row) => (row.kind === 'commit' ? row.commit : undefined)!

/**
 * The Commits tab (FR-11): each commit, oldest first, with a line "Since your last review" above
 * the commits after the last review of the viewer. A restack takes the reviewed commit out of
 * the pull request: then Kiln compares the patches (DEC-21). A commit opens Files changed at
 * that commit.
 */
export default class Commits extends Component<{ Args: { frame: PrFrame } }> {
  @service declare clock: ClockService
  @service('pr-frame') declare prFrame: PrFrameService

  /** The commits since the review, or null while Kiln compares the patches. */
  get since(): string[] | null {
    return this.prFrame.sinceOf(this.args.frame)
  }

  get rows(): Row[] {
    const { frame } = this.args
    const since = new Set(this.since ?? [])
    const rows: Row[] = []
    let marked = frame.reviewedOid === null || this.since === null
    for (const commit of frame.commits) {
      if (!marked && since.has(commit.oid)) {
        rows.push({ kind: 'since' })
        marked = true
      }
      rows.push({ kind: 'commit', commit })
    }
    return rows
  }

  /** True when the last review has no commit after it. */
  get noneSince(): boolean {
    return this.args.frame.reviewedOid !== null && this.since !== null && this.since.length === 0
  }

  agoOf = (iso: string): string => ago(iso, this.clock.clock.now())

  get filesAt(): [string, string, number, string] {
    return prModels(this.args.frame.pr, Tab.Files)
  }

  /** True while Kiln compares the patches (DEC-21). */
  get comparing(): boolean {
    return this.args.frame.reviewedOid !== null && this.since === null
  }

  /** Starts the compare of the patches after the render, when the frame needs it. */
  compare = modifier((_element: HTMLElement, [frame]: [PrFrame]) => {
    this.prFrame.compare(frame)
  })

  <template>
    <section
      class='kiln-commits'
      aria-labelledby='kiln-commits-title'
      data-test-kiln-commits
      {{this.compare @frame}}
    >
      <h2 id='kiln-commits-title' class='kiln-section-title'>{{commitsText
          @frame.counts.commits
        }}</h2>
      {{#if this.comparing}}
        <p class='kiln-muted' role='status' data-test-kiln-commits-comparing>Kiln compares the
          patches with the commits of your last review.</p>
      {{/if}}
      <ol class='kiln-commit-list'>
        {{#each this.rows as |row|}}
          {{#if (isSince row)}}
            <li class='kiln-since' data-test-kiln-commits-row data-test-kiln-commit-since>Since your
              last review</li>
          {{else}}
            {{#let (commitOf row) as |commit|}}
              <li class='kiln-commit' data-test-kiln-commits-row data-test-kiln-commit-row>
                <b class='kiln-commit-headline'>{{commit.headline}}</b>
                <LinkTo
                  @route='pr'
                  @models={{this.filesAt}}
                  @query={{hash range=commit.short}}
                  class='kiln-commit-sha'
                  aria-label='Files changed at {{commit.short}}'
                ><code>{{commit.short}}</code></LinkTo>
                <span class='kiln-muted'>{{commit.author}}
                  <time datetime={{commit.at}}>{{this.agoOf commit.at}}</time></span>
              </li>
            {{/let}}
          {{/if}}
        {{/each}}
      </ol>
      {{#if this.noneSince}}
        <p class='kiln-muted' data-test-kiln-commits-none>No commit since your last review.</p>
      {{/if}}
    </section>
  </template>
}
