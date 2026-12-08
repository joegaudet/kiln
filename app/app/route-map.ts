/** What a route map gets as `this`: the DSL of the Ember router. */
interface RouterDsl {
  route(name: string, options?: { path?: string }): void
}

/**
 * The routes of Kiln. The router of the app uses them, and so does the Jig page, so that a link
 * in a story renders (jig/main.ts).
 */
export function kilnRoutes(this: RouterDsl): void {
  // The PR frame (FR-9, DEC-22): #/pr/joegaudet/ember-lattice/226/conversation.
  this.route('pr', { path: '/pr/:owner/:repo/:number/:tab' })
  // The story stick (Kiln Tracker FR-7), behind the flag tracker.story-stick: the plans of the
  // repos of the list, and the stick of one plan (#/stick/joegaudet/ember-lattice/<folder>).
  this.route('stick')
  this.route('stick-plan', { path: '/stick/:owner/:repo/:plan' })
  // Operate (Kiln Tracker FR-3), behind the flag tracker.operate: the flags, the audit log and
  // the controls of a Benchdog rollout, for the owners (#/operate).
  this.route('operate')
  // The issues of the team of the user (Kiln Tracker WI-13), behind the flag tracker.issues: the
  // list or the board, and the issue panel (#/issues).
  this.route('issues')
  // The story stick over the issues of a project or a cycle (Kiln Tracker WI-16), behind the
  // flag tracker.issue-stick: #/issues/stick?project=Playwright%20driver.
  this.route('issue-stick', { path: '/issues/stick' })
  // Projects, cycles, triage and the inbox of the team of the user (Kiln Tracker WI-22), behind
  // the flag tracker.planning: #/issues/planning.
  this.route('planning', { path: '/issues/planning' })
  // The issue types, custom fields, templates and rules of the team (Kiln Tracker WI-26),
  // behind the flag tracker.parity: #/issues/settings.
  this.route('team-settings', { path: '/issues/settings' })
  // The feature cycles of the team of the user (Kiln Tracker WI-32), behind the flag
  // tracker.cycles: the delivery metrics, the feature now and its prediction (#/insights/cycles).
  this.route('cycles', { path: '/insights/cycles' })
  // The insights of the estimates of the team or of one project (Kiln Tracker WI-23), behind the
  // flags tracker.issues and tracker.forecast: #/insights/estimates?project=Reporter.
  this.route('estimates', { path: '/insights/estimates' })
  // The probe of FW-7: the screens of the iPhone Duo and what iOS keeps (#/fw7).
  this.route('fw7')
}
