import Service from '@ember/service'
import { tracked } from '@glimmer/tracking'
import type { TeamHistory } from '@kiln/tracker'

/**
 * The history of each team from its Live issues (Kiln Tracker FR-24): the forecast of a plan
 * needs it. A team with no history gets no forecast, and the Plan tile shows the work items.
 * shortcut: Kiln reads no Live issues yet, so only the stories and the tests give a history; read
 * it from the tracker server when the tracker steps ship it.
 */
export default class TeamHistoryService extends Service {
  @tracked histories: ReadonlyMap<string, TeamHistory> = new Map()

  /** The history of the team, or null. */
  of = (team: string): TeamHistory | null => this.histories.get(team) ?? null

  use(team: string, history: TeamHistory): void {
    this.histories = new Map(this.histories).set(team, history)
  }
}

declare module '@ember/service' {
  interface Registry {
    'team-history': TeamHistoryService
  }
}
