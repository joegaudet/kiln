// The closed sets of the tracker engine, as real enums (Kiln Tracker PRD FR-4 and FR-8).
import { Enum } from '@real-enums/core'

/**
 * The category of a workflow state (FR-8). The rank orders the ready work of a lane: finished
 * work first, then work in review, then started work, then the rest. A finished item has a
 * fixed length in a run of the simulation.
 */
export class StateCategory extends Enum {
  readonly rank: number
  readonly finished: boolean

  // No parameter property: the scripts load the packages with the type stripping of Node.
  constructor(value: string, rank: number, finished: boolean) {
    super(value)
    this.rank = rank
    this.finished = finished
  }

  static Triage = StateCategory.of('triage', 3, false)
  static Backlog = StateCategory.of('backlog', 3, false)
  static Todo = StateCategory.of('todo', 3, false)
  static Started = StateCategory.of('started', 2, false)
  static Review = StateCategory.of('review', 1, false)
  static Done = StateCategory.of('done', 0, true)
  static InRelease = StateCategory.of('in-release', 0, true)
  static Live = StateCategory.of('live', 0, true)
  static Canceled = StateCategory.of('canceled', 0, true)
}

/** How the stick places the bars (FR-4): by blockers only, or in lanes that do one bar at a time. */
export class PlaceMode extends Enum {
  static Blockers = PlaceMode.of('blockers')
  static Lanes = PlaceMode.of('lanes')
}

/** Why a bar starts where it starts (FR-4). */
export class WaitKind extends Enum {
  /** Nothing holds the bar: it starts at 0. */
  static Free = WaitKind.of('free')
  /** The bar starts at the end of its last blocker. */
  static After = WaitKind.of('after')
  /** The bar waits for the bar before it in its lane. */
  static Lane = WaitKind.of('lane')
}
