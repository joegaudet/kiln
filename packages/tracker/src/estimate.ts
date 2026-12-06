// The three-point estimate of an item (Kiln Tracker PRD FR-5), in points of the scale of its
// team. The minimum is the 10th percentile and the maximum is the 90th percentile (DEC-1).

export interface Estimate {
  min: number
  median: number
  max: number
}
