import Component from '@glimmer/component'
import { Badge } from '@ember-joinery/ember'
import type { LatticeCellSignature } from '@ember-lattice/ember'
import Signal, { type SignalKind } from './signal.gts'
import { groupSummary, mergeLineText, positionOf, prLine } from './text.ts'
import type { TreeRow } from './tree-rows.ts'

const pullRequests = (count: number) => `${count} pull ${count === 1 ? 'request' : 'requests'}`

/** The first cell of a row of the Tree view: a repo, a group or a pull request. */
export class PrCell extends Component<LatticeCellSignature> {
  get row(): TreeRow {
    return this.args.row.original as TreeRow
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
            <span class='kiln-merge-line' data-ready={{if group.mergeLine 'true'}}>
              {{mergeLineText group}}
            </span>
          </span>
        {{/let}}
      {{else}}
        {{#let (memberOf row) (groupOf row) as |member group|}}
          <span class='kiln-cell kiln-cell-pr'>
            {{#unless (isSingle group)}}
              <Badge @variant='secondary' class='kiln-pos'>{{positionOf member group}}</Badge>
            {{/unless}}
            <span class='kiln-pr-text'>
              <a
                class='kiln-pr-title'
                href={{member.pr.url}}
                target='_blank'
                rel='noopener noreferrer'
                tabindex='-1'
              >{{member.pr.title}}</a>
              <span class='kiln-muted'>{{prLine member}}</span>
            </span>
          </span>
        {{/let}}
      {{/if}}
    {{/let}}
  </template>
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
const isSingle = (group: { kind: string }) => group.kind === 'single'
