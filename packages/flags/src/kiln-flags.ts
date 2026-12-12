// The keys of the Benchdog flags of Kiln (Kiln Tracker FR-2). The app declares the same keys in
// `KILN_FLAGS` (app/app/services/flags.ts), and a test of the app checks that the lists agree.
// The server of your own makes each one in its mounted Benchdog (server/src/benchdog-mount.ts).
export const KILN_FLAG_KEYS = [
  'tracker.story-stick',
  'tracker.operate',
  'tracker.issues',
  'tracker.import',
  'tracker.issue-stick',
  'tracker.cycles',
  'tracker.views',
  'tracker.palette',
  'tracker.planning',
  'tracker.forecast',
  'tracker.linear',
  'tracker.parity',
] as const

export type KilnFlagKey = (typeof KILN_FLAG_KEYS)[number]
