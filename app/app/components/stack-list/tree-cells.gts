import Component from '@glimmer/component'
import { LinkTo } from '@ember/routing'
import { Badge } from '@ember-joinery/ember'
import type { LatticeCellSignature } from '@ember-lattice/ember'
import LinksChips from './links-chips.gts'
import PlanLine from './plan-line.gts'
import Signal, { type SignalKind } from './signal.gts'
import { groupSummary, mergeLineText, positionOf, prModels } from './text.ts'
import type { TreeRow } from './tree-rows.ts'
import { GroupKind, type Group } from '@kiln/stacks'

const pullRequests = (count: number) => `${count} pull ${count === 1 ? 'request' : 'requests'}`

/** The first cell of a row of the Tree view: a repo, a group or a pull request. */
export class PrCell extends Component<LatticeCellSignature> {
  get row(): TreeRow {
    return this.args.row.original as TreeRow
  }

  /** The phone layout has one column: its cell of a pull request shows the signals too. */
  get withSignals(): boolean {
    return false
  }

  <template>
    {{#let this.row as |row|}}
      {{#if (isRepo row)}}
        <span class='kiln-cell kiln-cell-repo'>
          <code class='kiln-repo'>{{repoOf row}}</code>
          <span class='kiln-muted'>{{pullRequests (countOf row)}}</span>
        </span>
      {{else if (isGroup row)}}
        {{#let (groupOf row) as |group|}}
          <span class='kiln-cell kiln-cell-group'>
            <span class='kiln-line'>
              <b class='kiln-group-label'>{{group.label}}</b>
              <span class='kiln-muted'>{{groupSummary group}}</span>
            </span>
            <span class='kiln-line'>
              <span class='kiln-merge-line' data-ready={{if group.mergeLine 'true'}}>
                {{mergeLineText group}}
              </span>
              <PlanLine @group={{group}} @inGrid={{true}} />
            </span>
          </span>
        {{/let}}
      {{else}}
        {{#let (memberOf row) (groupOf row) as |member group|}}
          <span
            class='kiln-cell kiln-cell-pr {{if (isSingle group) "kiln-pr-single"}}'
            data-test-kiln-pr={{if this.withSignals ''}}
          >
            {{#unless (isSingle group)}}
              <Badge @variant='secondary' class='kiln-pos'>{{positionOf member group}}</Badge>
            {{/unless}}
            <span class='kiln-pr-text'>
              {{! The grid has the focus: Enter on the row opens the pull request (FR-9). }}
              <LinkTo
                @route='pr'
                @models={{prModels member.pr}}
                class='kiln-pr-title'
                tabindex='-1'
                data-test-kiln-pr-title
              >{{member.pr.title}}</LinkTo>
              <span class='kiln-muted' data-test-kiln-pr-meta>
                <span data-test-kiln-pr-number>#{{member.pr.number}}</span>
                ·
                {{member.pr.head}}
                <LinksChips @member={{member}} @group={{group}} @inGrid={{true}} />
              </span>
            </span>
            {{#if this.withSignals}}
              <span class='kiln-signals'>
                <Signal @member={{member}} @kind='review' />
                <Signal @member={{member}} @kind='checks' />
                <Signal @member={{member}} @kind='restack' />
                <Signal @member={{member}} @kind='state' />
              </span>
            {{/if}}
          </span>
        {{/let}}
      {{/if}}
    {{/let}}
  </template>
}

/** The one cell of a row in the phone layout (FR-24): the first cell, with the signals. */
export class PrSignalsCell extends PrCell {
  override get withSignals(): boolean {
    return true
  }
}

/** A cell of a signal column. The column ID names the signal: review, checks, restack or state. */
export class SignalCell extends Component<LatticeCellSignature> {
  get member() {
    const row = this.args.row.original as TreeRow
    return row.kind === 'pr' ? row.member : null
  }

  get kind(): SignalKind {
    return this.args.column.id as SignalKind
  }

  <template>
    {{#if this.member}}
      <Signal @member={{this.member}} @kind={{this.kind}} />
    {{/if}}
  </template>
}

const isRepo = (row: TreeRow) => row.kind === 'repo'
const isGroup = (row: TreeRow) => row.kind === 'group'
const repoOf = (row: TreeRow) => (row.kind === 'repo' ? row.repo : '')
const countOf = (row: TreeRow) => (row.kind === 'repo' ? row.count : 0)
const groupOf = (row: TreeRow) => (row.kind === 'repo' ? undefined : row.group)!
const memberOf = (row: TreeRow) => (row.kind === 'pr' ? row.member : undefined)!
const isSingle = (group: Group) => group.kind === GroupKind.Single
