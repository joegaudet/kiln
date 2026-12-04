// The three views of the list (FR-6). Each one shows the same groups.
export const VIEWS = ['tree', 'cards', 'graph'] as const
export type View = (typeof VIEWS)[number]

export const VIEW_LABELS: Record<View, string> = { tree: 'Tree', cards: 'Cards', graph: 'Graph' }
