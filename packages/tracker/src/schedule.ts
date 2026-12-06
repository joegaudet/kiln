// The schedule engine of the story stick (Kiln Tracker PRD FR-4). A pure function: the same
// items and options give the same bars. The shared vectors in `spec/vectors` fix its output
// (NFR-2). The axis is in points: no bar has a date.
import { PlaceMode, StateCategory, WaitKind } from './enums.ts'
import type { Estimate } from './estimate.ts'

/** One item of a plan: a work item of a PRD or an issue. */
export interface PlanItem {
  id: string
  team: string
  state: StateCategory
  /** Null when the item has no estimate: the stick uses the team default. */
  estimate: Estimate | null
  /** The IDs of the items that block this item. An ID that is not in the plan does not block. */
  blockers: readonly string[]
}

export interface ScheduleOptions {
  mode: PlaceMode
  /** The lanes of each team in the lane mode. A team that is not in the list has 1 lane. */
  lanes?: Readonly<Record<string, number>> | undefined
  /** The order of the teams in the lane mode. Default: the order in which the items name them. */
  teams?: readonly string[] | undefined
  /** The estimate of an item with no estimate. */
  defaultEstimate: Estimate
  /** The view of what is left: finished work has no length. */
  remaining?: boolean | undefined
}

/** Why a bar starts where it starts, and the bar or the lane that holds it. */
export interface Wait {
  kind: WaitKind
  on?: { id: string; lane?: string }
}

export interface Bar {
  id: string
  start: number
  end: number
  length: number
  /** The lane of the bar in the lane mode, or null. */
  lane: string | null
  wait: Wait
  /** The points that the bar can move with no change to the span. Null in the lane mode. */
  slack: number | null
  /** True when the bar is on the chain that sets the span. */
  critical: boolean
  /** True when the item has no estimate, so the bar uses the team default. */
  defaulted: boolean
}

export interface Schedule {
  /** One bar for each placed item, in the order of the blockers. */
  bars: Bar[]
  /** From the start of the first bar to the end of the last bar, in points. */
  span: number
  /** The names of the lanes in the lane mode, in order. */
  lanes: string[]
  /** A loop of blockers, with its first item again at the end, or no item. */
  loop: string[]
  /** The items that a loop holds: the stick does not place them. */
  unplaced: string[]
}

interface Node {
  item: PlanItem
  estimate: Estimate
  defaulted: boolean
  blockers: string[]
  /** The length of the bar in the plan: the median, or 0 for finished work in the remaining view. */
  length: number
  /** True for finished work in the remaining view. */
  gone: boolean
}

/** The graph of a plan: the order of the blockers, and the chain after each item. */
export interface Prepared {
  nodes: Map<string, Node>
  order: string[]
  after: Map<string, string[]>
  /** The length of the longest chain from the start of each item to the end of the plan. */
  tail: Map<string, number>
  loop: string[]
  unplaced: string[]
  options: ScheduleOptions
}

/** Places the bars for the lengths of one run. */
export interface Placement {
  start: Map<string, number>
  end: Map<string, number>
  lane: Map<string, string>
  wait: Map<string, Wait>
  lanes: string[]
}

const EPSILON = 1e-9

/** The number at the end of an ID, so KLN-9 comes before KLN-10. */
function compareIds(a: string, b: string): number {
  const number = (id: string) => Number(/(\d+)$/.exec(id)?.[1] ?? Number.NaN)
  const [x, y] = [number(a), number(b)]
  if (Number.isNaN(x) || Number.isNaN(y) || x === y) return a < b ? -1 : a > b ? 1 : 0
  return x - y
}

/** Builds the graph of a plan. Each run of the simulation places the same graph again. */
export function prepare(items: readonly PlanItem[], options: ScheduleOptions): Prepared {
  const nodes = new Map<string, Node>()
  for (const item of items) {
    if (item.state === StateCategory.Canceled) continue
    const gone = options.remaining === true && item.state.finished
    const estimate = item.estimate ?? options.defaultEstimate
    nodes.set(item.id, {
      item,
      estimate,
      defaulted: item.estimate === null,
      blockers: [],
      length: gone ? 0 : estimate.median,
      gone,
    })
  }
  for (const node of nodes.values())
    node.blockers = [...new Set(node.item.blockers)].filter(id => nodes.has(id))

  const after = new Map<string, string[]>()
  for (const [id, node] of nodes)
    for (const blocker of node.blockers) after.set(blocker, [...(after.get(blocker) ?? []), id])

  // The order of the blockers (Kahn): an item comes after each of its blockers.
  const waiting = new Map([...nodes].map(([id, node]) => [id, node.blockers.length]))
  const queue = [...nodes.keys()].filter(id => waiting.get(id) === 0)
  const order: string[] = []
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    order.push(next)
    for (const id of after.get(next) ?? []) {
      const left = (waiting.get(id) ?? 0) - 1
      waiting.set(id, left)
      if (left === 0) queue.push(id)
    }
  }

  const placed = new Set(order)
  const unplaced = [...nodes.keys()].filter(id => !placed.has(id))
  const loop: string[] = []
  if (unplaced.length > 0) {
    // Each unplaced item has an unplaced blocker, so the walk comes back to an item it saw.
    const held = new Set(unplaced)
    const seen: string[] = []
    let current = unplaced[0] as string
    while (!seen.includes(current)) {
      seen.push(current)
      current = nodes.get(current)?.blockers.find(id => held.has(id)) as string
    }
    loop.push(...seen.slice(seen.indexOf(current)), current)
  }

  const tail = new Map<string, number>()
  for (const id of [...order].reverse()) {
    const next = (after.get(id) ?? []).filter(other => placed.has(other))
    const longest = Math.max(0, ...next.map(other => tail.get(other) ?? 0))
    tail.set(id, (nodes.get(id) as Node).length + longest)
  }

  return { nodes, order, after, tail, loop, unplaced, options }
}

/** The lanes of each team in the lane mode, in order. */
function lanesOf(prepared: Prepared): { team: string; name: string }[] {
  const { options, nodes } = prepared
  const teams = options.teams ?? [...new Set([...nodes.values()].map(node => node.item.team))]
  return teams.flatMap(team => {
    const count = Math.max(1, options.lanes?.[team] ?? 1)
    return Array.from({ length: count }, (_, index) => ({
      team,
      name: count > 1 ? `${team} · lane ${index + 1}` : team,
    }))
  })
}

/** Places each bar for the lengths of one run. */
export function place(prepared: Prepared, length: ReadonlyMap<string, number>): Placement {
  const { nodes, order, tail, options } = prepared
  const start = new Map<string, number>()
  const end = new Map<string, number>()
  const lane = new Map<string, string>()
  const wait = new Map<string, Wait>()
  const endOf = (id: string) => end.get(id) ?? 0
  const lengthOf = (id: string) => length.get(id) ?? 0
  // The blocker that ends last: the first one on a tie.
  const lastBlocker = (id: string) =>
    (nodes.get(id) as Node).blockers.reduce<string | null>(
      (last, blocker) => (last === null || endOf(blocker) > endOf(last) ? blocker : last),
      null,
    )

  if (options.mode === PlaceMode.Blockers) {
    for (const id of order) {
      const last = lastBlocker(id)
      const from = last === null ? 0 : endOf(last)
      start.set(id, from)
      end.set(id, from + lengthOf(id))
      wait.set(
        id,
        last !== null && from > 0
          ? { kind: WaitKind.After, on: { id: last } }
          : { kind: WaitKind.Free },
      )
    }
    return { start, end, lane, wait, lanes: [] }
  }

  // The lane mode: list scheduling. The ready item with the lowest rank of state goes first,
  // then the one with the longest chain after it, then the lowest ID. It takes the lane of its
  // team that is free first.
  const slots = lanesOf(prepared).map(slot => ({ ...slot, free: 0, last: null as string | null }))
  const done = new Set<string>()
  const ready = () =>
    order.filter(id => !done.has(id) && (nodes.get(id) as Node).blockers.every(b => done.has(b)))
  const before = (a: string, b: string) =>
    (nodes.get(a) as Node).item.state.rank - (nodes.get(b) as Node).item.state.rank ||
    (tail.get(b) ?? 0) - (tail.get(a) ?? 0) ||
    compareIds(a, b)
  while (done.size < order.length) {
    const id = ready().sort(before)[0] as string
    const team = (nodes.get(id) as Node).item.team
    const last = lastBlocker(id)
    const earliest = last === null ? 0 : endOf(last)
    const slot = slots.filter(s => s.team === team).sort((a, b) => a.free - b.free)[0]
    if (slot === undefined) throw new Error(`tracker: no lane for the team ${team}`)
    const from = Math.max(earliest, slot.free)
    start.set(id, from)
    end.set(id, from + lengthOf(id))
    lane.set(id, slot.name)
    wait.set(
      id,
      slot.free > earliest && slot.last !== null
        ? { kind: WaitKind.Lane, on: { id: slot.last, lane: slot.name } }
        : last !== null && earliest > 0
          ? { kind: WaitKind.After, on: { id: last } }
          : { kind: WaitKind.Free },
    )
    if (lengthOf(id) > 0) {
      slot.free = from + lengthOf(id)
      slot.last = id
    }
    done.add(id)
  }
  return { start, end, lane, wait, lanes: slots.map(slot => slot.name) }
}

/** The chain that sets the span: from the last bar, back through the bar that held each one. */
export function chainOf(prepared: Prepared, placement: Placement): Set<string> {
  const { start, end, wait } = placement
  const chain = new Set<string>()
  let current = prepared.order.reduce<string | null>(
    (last, id) => (last === null || (end.get(id) ?? 0) > (end.get(last) ?? 0) ? id : last),
    null,
  )
  while (current !== null && !chain.has(current)) {
    chain.add(current)
    const on = wait.get(current)?.on?.id
    const touches =
      on !== undefined && Math.abs((end.get(on) ?? 0) - (start.get(current) ?? 0)) < EPSILON
    current = touches ? on : null
  }
  return chain
}

/** The end of the last bar. */
export function spanOf(prepared: Prepared, placement: Placement): number {
  return Math.max(0, ...prepared.order.map(id => placement.end.get(id) ?? 0))
}

/** Places the bars of a plan with the medians (FR-4). */
export function schedule(items: readonly PlanItem[], options: ScheduleOptions): Schedule {
  const prepared = prepare(items, options)
  const { nodes, order, after } = prepared
  const length = new Map(order.map(id => [id, (nodes.get(id) as Node).length]))
  const placement = place(prepared, length)
  const span = spanOf(prepared, placement)
  const chain = chainOf(prepared, placement)

  // Slack, by blockers only: the latest end that does not move the span, less the end.
  const latest = new Map<string, number>()
  if (options.mode === PlaceMode.Blockers)
    for (const id of [...order].reverse()) {
      const next = after.get(id) ?? []
      const starts = next.map(other => (latest.get(other) ?? span) - (length.get(other) ?? 0))
      latest.set(id, Math.min(span, ...starts))
    }

  const bars = order.map((id): Bar => {
    const node = nodes.get(id) as Node
    const end = placement.end.get(id) ?? 0
    return {
      id,
      start: placement.start.get(id) ?? 0,
      end,
      length: node.length,
      lane: placement.lane.get(id) ?? null,
      wait: placement.wait.get(id) ?? { kind: WaitKind.Free },
      slack: options.mode === PlaceMode.Blockers ? (latest.get(id) ?? span) - end : null,
      critical: chain.has(id) && node.length > 0,
      defaulted: node.defaulted,
    }
  })
  return { bars, span, lanes: placement.lanes, loop: prepared.loop, unplaced: prepared.unplaced }
}
