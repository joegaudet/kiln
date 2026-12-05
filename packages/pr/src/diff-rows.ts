// The rows of Files changed (FR-12): one flat list for the virtual scroll of Lattice. Each file
// gives a row for its name, then its hunks and lines, with the threads and the annotations of the
// checks after the line that they are on.
import type { Annotation, Checks } from './checks.ts'
import {
  fileTree,
  hideWhitespace,
  splitRows,
  type DiffFile,
  type DiffLine,
  type SplitSide,
  type TreeNode,
} from './diff.ts'
import type { FrameCommit, PrFrame, Thread } from './model.ts'

export type DiffView = 'unified' | 'split'

interface Base {
  /** Unique in the list, and the same for the same row after a change of the marks. */
  id: string
  /** The index of the file of the row. */
  file: number
}

export type DiffRow =
  | (Base & {
      kind: 'file'
      path: string
      previousPath: string | null
      status: DiffFile['status']
      additions: number
      deletions: number
      url: string
      /** The open threads of the file. */
      threads: number
      annotations: number
    })
  | (Base & { kind: 'nopatch'; url: string })
  | (Base & { kind: 'hunk' | 'note'; text: string })
  | (Base & { kind: 'line'; line: DiffLine })
  | (Base & { kind: 'pair'; left: SplitSide | null; right: SplitSide | null })
  /** `at` is the line that the thread is on in the diff, or null under the name of the file. */
  | (Base & { kind: 'thread'; thread: Thread; at: number | null })
  | (Base & { kind: 'annotation'; annotation: Annotation })

export interface DiffOptions {
  view: DiffView
  hideWhitespace: boolean
  /** The threads of the pull request. Only the diff of all the changes has them. */
  threads?: Thread[]
  /** The annotations of the checks on the head. */
  annotations?: Annotation[]
}

type Mark = { kind: 'thread'; thread: Thread } | { kind: 'annotation'; annotation: Annotation }

/** The side and the line of a mark: a thread has its side, an annotation is on the head. */
function placeOf(mark: Mark): { side: 'LEFT' | 'RIGHT'; line: number } | null {
  if (mark.kind === 'annotation') return { side: 'RIGHT', line: mark.annotation.endLine }
  const { thread } = mark
  return thread.outdated || thread.line === null ? null : { side: thread.side, line: thread.line }
}

const sideKey = (side: 'LEFT' | 'RIGHT', line: number) => `${side}:${line}`

/** The keys of the lines that a row shows: `LEFT:n` for the base, `RIGHT:n` for the head. */
function keysOf(row: DiffRow): string[] {
  if (row.kind === 'line') {
    const { line } = row
    if (line.kind === 'del') return [sideKey('LEFT', line.old!)]
    if (line.kind === 'add') return [sideKey('RIGHT', line.new!)]
    if (line.kind === 'context') return [sideKey('LEFT', line.old!), sideKey('RIGHT', line.new!)]
    return []
  }
  if (row.kind === 'pair')
    return [
      ...(row.left ? [sideKey('LEFT', row.left.num)] : []),
      ...(row.right ? [sideKey('RIGHT', row.right.num)] : []),
    ]
  return []
}

function markRow(mark: Mark, file: number, at: number | null): DiffRow {
  return mark.kind === 'thread'
    ? { id: `${file}:t:${mark.thread.id}`, file, kind: 'thread', thread: mark.thread, at }
    : {
        id: `${file}:a:${mark.annotation.endLine}:${mark.annotation.title ?? ''}:${mark.annotation.message}`,
        file,
        kind: 'annotation',
        annotation: mark.annotation,
      }
}

/** The rows of the lines of one file, in the view. */
function lineRows(file: DiffFile, index: number, options: DiffOptions): DiffRow[] {
  const lines = options.hideWhitespace ? hideWhitespace(file.lines) : file.lines
  if (options.view === 'unified')
    return lines.map((line, n): DiffRow => {
      const id = `${index}:${n}`
      return line.kind === 'hunk' || line.kind === 'note'
        ? { id, file: index, kind: line.kind, text: line.text }
        : { id, file: index, kind: 'line', line }
    })
  return splitRows(lines).map((row, n): DiffRow => {
    const id = `${index}:${n}`
    return row.kind === 'pair'
      ? { id, file: index, kind: 'pair', left: row.left, right: row.right }
      : { id, file: index, kind: row.kind, text: row.text }
  })
}

/** The rows of the diff, with each mark after its line, or under the file when no line shows it. */
export function diffRows(files: DiffFile[], options: DiffOptions): DiffRow[] {
  const marksOf = new Map<string, Mark[]>()
  const add = (path: string, mark: Mark) => marksOf.set(path, [...(marksOf.get(path) ?? []), mark])
  for (const thread of options.threads ?? []) add(thread.path, { kind: 'thread', thread })
  for (const annotation of options.annotations ?? [])
    add(annotation.path, { kind: 'annotation', annotation })

  const rows: DiffRow[] = []
  files.forEach((file, index) => {
    const marks = marksOf.get(file.path) ?? []
    const lines = lineRows(file, index, options)
    // The marks of each line. The marks of no line that shows go under the name of the file.
    const shown = new Set(lines.flatMap(keysOf))
    const atLine = new Map<string, Mark[]>()
    const under: Mark[] = []
    for (const mark of marks) {
      const place = placeOf(mark)
      const key = place === null ? null : sideKey(place.side, place.line)
      if (key === null || !shown.has(key)) under.push(mark)
      else atLine.set(key, [...(atLine.get(key) ?? []), mark])
    }
    rows.push({
      id: `${index}:file`,
      file: index,
      kind: 'file',
      path: file.path,
      previousPath: file.previousPath,
      status: file.status,
      additions: file.additions,
      deletions: file.deletions,
      url: file.url,
      threads: marks.filter(mark => mark.kind === 'thread' && !mark.thread.resolved).length,
      annotations: marks.filter(mark => mark.kind === 'annotation').length,
    })
    for (const mark of under) rows.push(markRow(mark, index, null))
    if (file.noPatch)
      rows.push({ id: `${index}:nopatch`, file: index, kind: 'nopatch', url: file.url })
    for (const row of lines) {
      rows.push(row)
      for (const key of keysOf(row)) {
        const here = atLine.get(key)
        if (here === undefined) continue
        // A line of context has two keys: its marks come once.
        atLine.delete(key)
        const line = Number(key.split(':')[1])
        for (const mark of here) rows.push(markRow(mark, index, line))
      }
    }
  })
  return rows
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** The marks of a file in words, for example "1 open thread, 2 annotations", or "" for none. */
export function marksText(counts: { threads: number; annotations: number }): string {
  return [
    ...(counts.threads > 0 ? [plural(counts.threads, 'open thread')] : []),
    ...(counts.annotations > 0 ? [plural(counts.annotations, 'annotation')] : []),
  ].join(', ')
}

/** The files in the order of the file tree, so that j goes down the tree. */
export function inTreeOrder(files: DiffFile[]): DiffFile[] {
  const byPath = new Map(files.map(file => [file.path, file]))
  const paths: string[] = []
  const walk = (nodes: TreeNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'file') paths.push(node.path)
      else walk(node.children)
    }
  }
  walk(fileTree(files.map(file => file.path)))
  return paths.map(path => byPath.get(path)!)
}

/** The index of the row of each file: the keys j and k go to them. */
export function fileStarts(rows: DiffRow[]): number[] {
  return rows.flatMap((row, index) => (row.kind === 'file' ? [index] : []))
}

/** The annotations of all the jobs of the checks. */
export function annotationsOf(checks: Checks): Annotation[] {
  return checks.groups.flatMap(group => group.jobs.flatMap(job => job.annotations))
}

export interface RangeOption {
  value: string
  text: string
}

/** The range menu: all the changes, then each commit, oldest first (FR-12). */
export function rangeOptions(frame: PrFrame): RangeOption[] {
  const files = frame.counts.files
  return [
    { value: 'all', text: `All changes (${files} ${files === 1 ? 'file' : 'files'})` },
    ...frame.commits.map(commit => ({
      value: commit.short,
      text: `${commit.short} ${commit.headline}`,
    })),
  ]
}

/** The commit of a range, or null for all the changes (no range, `all` or an unknown commit). */
export function rangeCommit(frame: PrFrame, range: string | null): FrameCommit | null {
  if (range === null || range === 'all') return null
  return frame.commits.find(commit => commit.short === range) ?? null
}
