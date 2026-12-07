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
  // The polish report of one round of a pull request (FR-16 of the ladders and insights PRD, board
  // PolishReport): #/pr/joegaudet/harnessed/144/polish/3.
  this.route('polish-report', { path: '/pr/:owner/:repo/:number/polish/:round' })
  // The stack page (FR-17 of the ladders and insights PRD): #/stack/joegaudet/ember-lattice/12.
  this.route('stack', { path: '/stack/:owner/:repo/:number' })
  // The plans of the repos of the list, and the Plan page of one plan (FR-19 of the ladders and
  // insights PRD): #/plan/joegaudet/ember-lattice/prd/2026-12-01-lattice-plan.
  this.route('plans')
  this.route('plan', { path: '/plan/:owner/:repo/*key' })
  // The Coder insights screen of one repo (FR-23 of the ladders and insights PRD):
  // #/repo/joegaudet/ember-lattice/insights.
  this.route('insights', { path: '/repo/:owner/:repo/insights' })
  // The story stick (Kiln Tracker FR-7), behind the flag tracker.story-stick: the plans of the
  // repos of the list, and the stick of one plan (#/stick/joegaudet/ember-lattice/<folder>).
  this.route('stick')
  this.route('stick-plan', { path: '/stick/:owner/:repo/:plan' })
  // The probe of FW-7: the screens of the iPhone Duo and what iOS keeps (#/fw7).
  this.route('fw7')
}
