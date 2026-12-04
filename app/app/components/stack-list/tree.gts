import Component from '@glimmer/component'
import { cached } from '@glimmer/tracking'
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
import { PrCell, SignalCell } from './tree-cells.gts'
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

const columns: Array<ColumnDef<typeof features, TreeRow>> = [
  {
    id: 'pr',
    header: 'Pull request',
    size: 520,
    accessorFn: row => row.id,
    meta: { lattice: { cell: PrCell } },
  },
  signalColumn('review', 'Review'),
  signalColumn('checks', 'Checks'),
  signalColumn('restack', 'Restack'),
  signalColumn('state', 'State'),
]

/** The Tree view (FR-6): the Lattice treegrid of repos, groups and pull requests. */
export default class Tree extends Component<{ Args: { groups: Group[]; label: string } }> {
  @cached
  get table() {
    return constructTable({
      features,
      columns,
      data: treeRows(this.args.groups),
      getRowId: (row: TreeRow) => row.id,
      getSubRows: childrenOf,
      initialState: { expanded: true },
    })
  }

  <template>
    <div class='kiln-tree'>
      <LatticeGrid @table={{this.table}} @label={{@label}} @rowHeight={{52}} />
    </div>
  </template>
}
