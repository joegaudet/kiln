import { describe, expect, it } from 'vitest'
import { PlaceMode, StateCategory, simulate, type SimulateOptions } from '@kiln/tracker'
import { defaultEstimate, itemsOf, vectors, type VectorCase } from './vectors.ts'

const optionsOf = (vector: VectorCase): SimulateOptions => ({
  mode: PlaceMode.valueFor(vector.options.mode) as PlaceMode,
  lanes: 'lanes' in vector.options ? vector.options.lanes : undefined,
  remaining: 'remaining' in vector.options ? vector.options.remaining : false,
  defaultEstimate,
  runs: vectors.runs,
  seed: vectors.seed,
})

describe('the range of a plan (Kiln Tracker FR-6)', () => {
  for (const vector of vectors.cases) {
    it(`gives the range and the shares of the vector "${vector.name}"`, () => {
      const range = simulate(itemsOf(vector.change), optionsOf(vector))

      expect(range.p10).toBeCloseTo(vector.range.p10, 9)
      expect(range.p50).toBeCloseTo(vector.range.p50, 9)
      expect(range.p90).toBeCloseTo(vector.range.p90, 9)
      expect(Object.keys(range.share).sort()).toEqual(Object.keys(vector.share).sort())
      for (const [id, share] of Object.entries(vector.share))
        expect(range.share[id]).toBeCloseTo(share, 9)
    })
  }

  it('gives 13 to 28 points with a median of 17 for the rebuild plan by blockers', () => {
    const range = simulate(itemsOf(), { mode: PlaceMode.Blockers, defaultEstimate })

    expect([range.p10, range.p50, range.p90].map(Math.round)).toEqual([13, 17, 28])
    // WI-11 sets the span in about two runs of three.
    expect(range.share['WI-11']).toBeCloseTo(0.67, 2)
  })

  it('gives the same range for the same seed, and another range for another seed', () => {
    const options = { mode: PlaceMode.Blockers, defaultEstimate, seed: 3 }
    const first = simulate(itemsOf(), options)

    expect(simulate(itemsOf(), options)).toEqual(first)
    expect(simulate(itemsOf(), { ...options, seed: 4 }).p50).not.toBe(first.p50)
  })

  it('keeps finished work at its median in each run', () => {
    const done = { min: 1, median: 4, max: 20 }
    const range = simulate(
      [{ id: 'KLN-1', team: 'Kiln', state: StateCategory.Done, estimate: done, blockers: [] }],
      { mode: PlaceMode.Blockers, defaultEstimate, runs: 50 },
    )

    expect([range.p10, range.p50, range.p90]).toEqual([4, 4, 4])
    expect(range.share).toEqual({ 'KLN-1': 1 })
  })

  it('gives a plan with no items a range of 0', () => {
    const range = simulate([], { mode: PlaceMode.Blockers, defaultEstimate })
    expect([range.p10, range.p50, range.p90]).toEqual([0, 0, 0])
  })
})
