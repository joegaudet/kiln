// The time of an event in the PR frame, as the mock-ups say it: "20 min ago", "2 d ago".

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** The time from `iso` to `now`, in the largest whole unit. After 30 days, the date. */
export function ago(iso: string, now: number): string {
  const at = Date.parse(iso)
  const past = now - at
  if (past < 0) return 'now'
  if (past < MINUTE) return `${Math.floor(past / 1000)} s ago`
  if (past < HOUR) return `${Math.floor(past / MINUTE)} min ago`
  if (past < DAY) return `${Math.floor(past / HOUR)} h ago`
  if (past < 30 * DAY) return `${Math.floor(past / DAY)} d ago`
  return `on ${new Date(at).toISOString().slice(0, 10)}`
}
