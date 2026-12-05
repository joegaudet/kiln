import Component from '@glimmer/component'
import { htmlSafe, type SafeString } from '@ember/template'
import { modifier } from 'ember-modifier'
import { Badge } from '@ember-joinery/ember'
import { VirtualScroll } from '@ember-lattice/virtual'
import { marksText, type Annotation, type DiffLine, type DiffRow, type SplitSide } from '@kiln/pr'
import type { DiffScroll } from './diff-scroll.ts'

interface View {
  id: string
  index: number
  row: DiffRow
  style: SafeString
}

const SIGNS = { add: '+', del: '-', context: '', hunk: '', note: '' } as const
const signOf = (side: DiffLine | SplitSide) => SIGNS[side.kind]
const STATUS_WORDS: Record<string, string> = {
  added: 'Added',
  removed: 'Removed',
  renamed: 'Renamed',
  copied: 'Copied',
}
const statusWord = (status: string) => STATUS_WORDS[status] ?? null
const LEVEL_WORDS = { failure: 'Failure', warning: 'Warning', notice: 'Notice' } as const
const levelWord = (annotation: Annotation) => LEVEL_WORDS[annotation.level]
const is = (row: DiffRow, kind: DiffRow['kind']) => row.kind === kind
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '])
const counts = (row: DiffRow) => (row.kind === 'file' ? marksText(row) : '')
// The fields of one kind of row: the template checks the kind first with `is`.
const fileOf = (row: DiffRow) => row as Extract<DiffRow, { kind: 'file' }>
const lineOf = (row: DiffRow) => (row as Extract<DiffRow, { kind: 'line' }>).line
const pairOf = (row: DiffRow) => row as Extract<DiffRow, { kind: 'pair' }>
const threadOf = (row: DiffRow) => row as Extract<DiffRow, { kind: 'thread' }>
const annotationOf = (row: DiffRow) => (row as Extract<DiffRow, { kind: 'annotation' }>).annotation
const textOf = (row: DiffRow) => (row.kind === 'hunk' || row.kind === 'note' ? row.text : '')
const urlOf = (row: DiffRow) => (row.kind === 'nopatch' || row.kind === 'file' ? row.url : '')

interface DiffViewSignature {
  Args: {
    scroll: DiffScroll
    rows: DiffRow[]
    /** The path of each file, by its index. */
    paths: string[]
    label: string
    /** The row of the thread or the annotation that n and p went to. */
    mark: number | null
    /** The row of the place after a load or a fold (FR-25). */
    focus: number | null
    /** The number of loads and folds that gave the focus to the row of the place. */
    focusCount: number
    /** True once after each load or fold: the row of the place then takes the focus. */
    claimFocus: () => boolean
    opens: (url: string | null) => boolean
  }
}

/**
 * The diff of Files changed (FR-12): the virtual scroll of Lattice draws only the rows on the
 * screen. Each row is an item of one list: the name of a file, a hunk, a line or a pair of lines,
 * a thread or an annotation. The signs + and - say what the colours say.
 */
export default class DiffView extends Component<DiffViewSignature> {
  get views(): View[] {
    const { rows } = this.args
    const views: View[] = []
    for (const item of this.args.scroll.state.virtualItems) {
      const row = rows[item.index]
      // The first render after a change of the rows can still have the old keys.
      if (row === undefined || row.id !== String(item.key)) continue
      views.push({
        id: row.id,
        index: item.index,
        row,
        style: htmlSafe(`transform: translateY(${item.start}px)`),
      })
    }
    return views
  }

  get sizerStyle(): SafeString {
    return htmlSafe(`block-size: ${this.args.scroll.state.totalSize}px`)
  }

  pathOf = (row: DiffRow): string => this.args.paths[row.file] ?? ''
  isMark = (index: number): boolean => this.args.mark === index
  isFocus = (index: number): boolean => this.args.focus === index
  takesFocus = (index: number): boolean => this.args.mark === index || this.args.focus === index

  /** Give the virtualizer the rows after the render, never during it. */
  sync = modifier((_element: HTMLElement, [rows]: [DiffRow[]]) => {
    this.args.scroll.setRows(rows)
  })

  /** A wheel, a touch, a pointer or a scroll key on the diff starts a scroll of the user. */
  intent = modifier((element: HTMLElement) => {
    const { userIntent } = this.args.scroll
    const onKey = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) userIntent()
    }
    const events = ['wheel', 'touchstart', 'pointerdown'] as const
    for (const name of events) element.addEventListener(name, userIntent, { passive: true })
    element.addEventListener('keydown', onKey)
    return () => {
      for (const name of events) element.removeEventListener(name, userIntent)
      element.removeEventListener('keydown', onKey)
    }
  })

  /** Measure a row (ResizeObserver, through the virtualizer), as LatticeList does. */
  measure = modifier((element: HTMLElement, [id]: [string, number]) => {
    const virtualizer = this.args.scroll.state.virtualizer
    const run = () => {
      if (!element.isConnected) return
      if (virtualizer.options.getItemKey(Number(element.dataset['index'])) === id)
        virtualizer.measureElement(element)
    }
    if (virtualizer.options.getItemKey(Number(element.dataset['index'])) === id) run()
    else queueMicrotask(run)
    return () => virtualizer.measureElement(null)
  })

  /**
   * The thread or the annotation that n and p went to gets the focus, so a reader reads it. The
   * row of the place gets it after each load or fold (`@focusCount` counts them). The virtual
   * scroll can draw that row again; the new row takes the focus back only when no other element
   * out of the diff has it.
   */
  focus = modifier((element: HTMLElement, [mark, place]: [boolean, boolean, number]) => {
    if (!mark && !place) return
    if (mark || this.args.claimFocus() || this.#focusIsFree(element))
      element.focus({ preventScroll: true })
  })

  #focusIsFree(element: HTMLElement): boolean {
    const active = document.activeElement
    if (active === null || active === document.body) return true
    return element.closest('.kiln-diff')?.contains(active) ?? false
  }

  <template>
    <div
      class='kiln-diff'
      role='region'
      aria-label='Diff'
      tabindex='0'
      data-rows={{@rows.length}}
      data-test-kiln-diff
      {{VirtualScroll @scroll.state}}
      {{this.sync @rows}}
      {{this.intent}}
    >
      <div class='kiln-diff-sizer' role='list' aria-label={{@label}} style={{this.sizerStyle}}>
        {{#each this.views key='id' as |view|}}
          <div
            class='kiln-diff-row'
            role='listitem'
            data-kind={{view.row.kind}}
            data-path={{this.pathOf view.row}}
            data-index={{view.index}}
            data-current={{if (this.isMark view.index) 'true'}}
            tabindex={{if (this.takesFocus view.index) '-1'}}
            style={{view.style}}
            data-test-kiln-diff-row
            {{this.measure view.id view.index}}
            {{this.focus (this.isMark view.index) (this.isFocus view.index) @focusCount}}
          >
            {{#if (is view.row 'file')}}
              {{#let (fileOf view.row) as |file|}}
                <div class='kiln-diff-file'>
                  <code class='kiln-diff-path'>{{file.path}}</code>
                  {{#if (statusWord file.status)}}
                    <Badge @variant='secondary'>{{statusWord file.status}}</Badge>
                  {{/if}}
                  <span class='kiln-counts'>
                    <span class='kiln-added'>+{{file.additions}}</span>
                    <span class='kiln-removed'>−{{file.deletions}}</span>
                  </span>
                  {{#if (counts file)}}
                    <span class='kiln-muted'>{{counts file}}</span>
                  {{/if}}
                </div>
              {{/let}}
            {{else if (is view.row 'nopatch')}}
              <p class='kiln-diff-nopatch'>
                GitHub sends no diff for this file.
                {{#if (@opens (urlOf view.row))}}
                  <a href={{urlOf view.row}} target='_blank' rel='noopener noreferrer'>Open on
                    GitHub</a>
                {{/if}}
              </p>
            {{else if (is view.row 'hunk')}}
              <code class='kiln-diff-hunk'>{{textOf view.row}}</code>
            {{else if (is view.row 'note')}}
              <span class='kiln-diff-note kiln-muted'>{{textOf view.row}}</span>
            {{else if (is view.row 'line')}}
              {{#let (lineOf view.row) as |line|}}
                <div class='kiln-diff-line' data-change={{line.kind}}>
                  <span class='kiln-ln'>{{line.old}}</span>
                  <span class='kiln-ln'>{{line.new}}</span>
                  <span class='kiln-sign'>{{signOf line}}</span>
                  <code class='kiln-code'>{{line.text}}</code>
                </div>
              {{/let}}
            {{else if (is view.row 'pair')}}
              {{#let (pairOf view.row) as |pair|}}
                <div class='kiln-diff-pair'>
                  {{#if pair.left}}
                    <div class='kiln-diff-side' data-change={{pair.left.kind}}>
                      <span class='kiln-ln'>{{pair.left.num}}</span>
                      <span class='kiln-sign'>{{signOf pair.left}}</span>
                      <code class='kiln-code'>{{pair.left.text}}</code>
                    </div>
                  {{else}}
                    <div class='kiln-diff-side' data-change='none'></div>
                  {{/if}}
                  {{#if pair.right}}
                    <div class='kiln-diff-side' data-change={{pair.right.kind}}>
                      <span class='kiln-ln'>{{pair.right.num}}</span>
                      <span class='kiln-sign'>{{signOf pair.right}}</span>
                      <code class='kiln-code'>{{pair.right.text}}</code>
                    </div>
                  {{else}}
                    <div class='kiln-diff-side' data-change='none'></div>
                  {{/if}}
                </div>
              {{/let}}
            {{else if (is view.row 'thread')}}
              {{#let (threadOf view.row) as |mark|}}
                <div class='kiln-diff-mark' data-resolved={{if mark.thread.resolved 'true'}}>
                  <p class='kiln-diff-mark-head'>
                    {{#if mark.thread.outdated}}
                      Outdated thread, first on line
                      {{mark.thread.originalLine}}
                    {{else}}
                      Thread on line
                      {{if mark.at mark.at mark.thread.line}}
                    {{/if}}
                    {{#if mark.thread.resolved}}
                      <Badge @variant='secondary'>Resolved</Badge>
                    {{/if}}
                  </p>
                  {{#each mark.thread.comments as |comment|}}
                    <div class='kiln-diff-comment'>
                      <b>{{comment.author}}</b>
                      <p>{{comment.body}}</p>
                    </div>
                  {{/each}}
                </div>
              {{/let}}
            {{else if (is view.row 'annotation')}}
              {{#let (annotationOf view.row) as |annotation|}}
                <div class='kiln-diff-mark' data-level={{annotation.level}}>
                  <p>
                    <b>{{levelWord annotation}}</b>
                    {{#if annotation.title}}{{annotation.title}}{{/if}}
                  </p>
                  <p>{{annotation.message}}</p>
                </div>
              {{/let}}
            {{/if}}
          </div>
        {{/each}}
      </div>
    </div>
  </template>
}
