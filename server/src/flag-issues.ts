// The cron job of the flags also moves issues and files OPS issues (Kiln Tracker FR-19, FR-20,
// WI-18). It reads each flag source through @kiln/flags, so a read-only provider such as Waffle
// moves issues too. Benchdog sends its events to POST /hooks/benchdog, so it is not polled here.
import { FlagStatus, withBake } from '@kiln/flags'
import { CycleEventKind } from '@kiln/tracker'
import { OpsKind, ReleaseStep, releaseStepOf } from '@kiln/tracker-docs'
import { operateAnswer, type OperateDeps } from './operate.ts'
import { savedHistories } from './poll.ts'
import type { Tracker } from './tracker.ts'

/**
 * Moves the merged issues of each polled flag to In release at its first step over 0%, and to
 * Live after 24 hours at 100%. Files an OPS issue for each stale flag of Operate. A move only
 * goes forward and an OPS issue has a fixed ID, so each run of the cron job can send them again.
 */
export async function syncFlagIssues(
  deps: OperateDeps,
  tracker: Pick<Tracker, 'releaseFlag' | 'fileOps'>,
): Promise<{ moved: string[]; filed: string[] }> {
  const moved: string[] = []
  const filed: string[] = []
  const now = deps.now()
  for (const { history } of (await savedHistories(deps.db)).values())
    for (const flag of history.histories()) {
      const events = withBake(flag.events, { now })
      const release = events.find(event => releaseStepOf(event) === ReleaseStep.Release)
      const live = events.find(event => event.kind === CycleEventKind.Completed)
      if (release)
        moved.push(...(await tracker.releaseFlag(flag.key, ReleaseStep.Release, release.at)).moved)
      if (live)
        moved.push(...(await tracker.releaseFlag(flag.key, ReleaseStep.Live, live.at)).moved)
    }
  const { flags } = await operateAnswer(deps)
  for (const flag of flags.filter(flag => flag.status === FlagStatus.Stale.value)) {
    const key = await tracker.fileOps(
      {
        kind: OpsKind.Stale,
        flag: flag.key,
        title: `Remove the flag ${flag.key}`,
        dedupe: `stale/${flag.source}/${flag.key}`,
      },
      now,
      deps.owners,
    )
    if (key) filed.push(key)
  }
  return { moved, filed }
}
