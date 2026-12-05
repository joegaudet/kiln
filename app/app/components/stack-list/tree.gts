import Component from '@glimmer/component'
import { isDestroying } from '@ember/destroyable'
import { service } from '@ember/service'
import { waitForPromise } from '@ember/test-waiters'
import { modifier } from 'ember-modifier'
import {
  columnSizingFeature,
  constructTable,
  createExpandedRowModel,
  emberReactivityBindings,
  rowExpandingFeature,
  tableFeatures,
  type ColumnDef,
} from '@ember-lattice/core'
import { LatticeGrid } from '@ember-lattice/ember'
import type { Group } from '@kiln/stacks'
import type RouterService from '@ember/routing/router-service'
import type { Layout } from './layout.ts'
import { prModels } from './text.ts'
import { PrCell, PrSignalsCell, SignalCell } from './tree-cells.gts'
import { childrenOf, treeRows, type TreeRow } from './tree-rows.ts'

// The expanding feature and its row model make the grid a treegrid (ADR 0018 of Lattice).
const features = tableFeatures({
  coreReactivityFeature: emberReactivityBindings(),
  columnSizingFeature,
  rowExpandingFeature,
  expandedRowModel: createExpandedRowModel(),
})

const signalColumn = (
  id: 'review' | 'checks' | 'restack' | 'state',
  header: string,
): ColumnDef<typeof features, TreeRow> => ({
  id,
  header,
  size: 150,
  accessorFn: row => (row.kind === 'pr' ? row.member.signals[id].word : ''),
  meta: { lattice: { cell: SignalCell } },
})

const prColumn: ColumnDef<typeof features, TreeRow> = {
  id: 'pr',
  header: 'Pull request',
  size: 520,
  accessorFn: row => row.id,
  meta: { lattice: { cell: PrCell } },
}

const WIDE: Array<ColumnDef<typeof features, TreeRow>> = [
  prColumn,
  signalColumn('review', 'Review'),
  signalColumn('checks', 'Checks'),
  signalColumn('restack', 'Restack'),
  signalColumn('state', 'State'),
]

/**
 * The phone layout (FR-24): one column that takes the width. The cell of a pull request has
 * its signals on a third line.
 */
const PHONE: Array<ColumnDef<typeof features, TreeRow>> = [
  { ...prColumn, size: 240, flex: 1, meta: { lattice: { cell: PrSignalsCell } } },
]

/**
 * The Tree view (FR-6): the Lattice treegrid of repos, groups and pull requests.
 *
 * The view keeps one table. New groups and a new layout go into it with `setOptions`, as the
 * Lattice examples do. A new table would lose the rows that the user collapsed, and LatticeGrid
 * 1.0 gives a new table at the same width no flex pass, so the phone column would lose its width.
 */
export default class Tree extends Component<{
  Args: { groups: Group[]; label: string; layout: Layout }
}> {
  @service declare router: RouterService

  get phone(): boolean {
    return this.args.layout === 'phone'
  }

  /**
   * Enter on a cell of a pull request opens it in the PR frame (FR-9). In the grid, the title and
   * the chips are not tab stops: the plan panel of the frame has the links (FR-7).
   */
  activate = ({ row }: { row: { original: unknown } }): void => {
    const tree = row.original as TreeRow
    if (tree.kind === 'pr') void this.router.transitionTo('pr', ...prModels(tree.member.pr))
  }

  /** The groups and the layout that the table has now. */
  #shown = { groups: this.args.groups, phone: this.phone }

  readonly table = constructTable({
    features,
    columns: this.phone ? PHONE : WIDE,
    data: treeRows(this.args.groups),
    getRowId: (row: TreeRow) => row.id,
    getSubRows: childrenOf,
    initialState: { expanded: true },
    // A refresh gives new rows with the same IDs: a group that the user collapsed stays so.
    autoResetExpanded: false,
  })

  /**
   * Puts new groups or a new layout into the table. A tracked write must wait until the render
   * ends, so the change goes in a microtask, before the browser paints.
   */
  syncTable = modifier((_element: HTMLElement, [groups, phone]: [Group[], boolean]) => {
    if (groups === this.#shown.groups && phone === this.#shown.phone) return
    const layoutChanged = phone !== this.#shown.phone
    this.#shown = { groups, phone }
    void waitForPromise(
      Promise.resolve().then(() => {
        if (isDestroying(this) || this.#shown.groups !== groups || this.#shown.phone !== phone)
          return
        // The sizes of one layout do not apply to the columns of the other.
        if (layoutChanged) this.table.setColumnSizing({})
        this.table.setOptions(old => ({
          ...old,
          columns: phone ? PHONE : WIDE,
          data: treeRows(groups),
        }))
      }),
    )
  })

  <template>
    <div class='kiln-tree' data-test-kiln-tree {{this.syncTable @groups this.phone}}>
      {{! A row of the phone layout has three lines, and a long title wraps: each row is measured.
        A new grid for each layout: the row height of a grid does not change. }}
      {{#if this.phone}}
        <LatticeGrid
          @table={{this.table}}
          @label={{@label}}
          @rowHeight='auto'
          @onCellActivate={{this.activate}}
        />
      {{else}}
        <LatticeGrid
          @table={{this.table}}
          @label={{@label}}
          @rowHeight={{52}}
          @onCellActivate={{this.activate}}
        />
      {{/if}}
    </div>
  </template>
}
