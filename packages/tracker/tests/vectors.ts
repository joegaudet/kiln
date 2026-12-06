// Reads the shared vectors of the engine (Kiln Tracker PRD, NFR-2) into the types of the package.
import { StateCategory, type Estimate, type PlanItem } from '@kiln/tracker'
import vectors from '../spec/vectors/rebuild-plan.json'

export { vectors }

export type VectorCase = (typeof vectors.cases)[number]

interface Change {
  withoutEstimate?: string[]
  addBlocker?: string[]
}

/** The items of the vectors, with the change of a case: no estimate, or one more blocker. */
export function itemsOf(change: Change = {}): PlanItem[] {
  return vectors.items.map(item => {
    const extra = change.addBlocker?.[0] === item.id ? [change.addBlocker[1] as string] : []
    return {
      id: item.id,
      team: item.team,
      state: StateCategory.valueFor(item.state) as StateCategory,
      estimate: change.withoutEstimate?.includes(item.id) ? null : (item.estimate as Estimate),
      blockers: [...item.blockers, ...extra],
    }
  })
}

export const defaultEstimate: Estimate = vectors.default
