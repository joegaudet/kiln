/** One page of the guide: its route, and its name in the contents. */
export interface Page {
  route: string
  name: string
}

/**
 * The pages of the guide, in groups, in the order of the contents. `index` is the overview at the
 * root. The pages of the group Plan are about the tracker: each one says what is built.
 */
export const GROUPS: { name: string; pages: Page[] }[] = [
  {
    name: 'Start',
    pages: [
      { route: 'index', name: 'Overview' },
      { route: 'install', name: 'Install the desktop app' },
      { route: 'pwa', name: 'Use the PWA' },
      { route: 'sign-in', name: 'Sign in' },
      { route: 'demo', name: 'Try the demo' },
    ],
  },
  {
    name: 'Review',
    pages: [
      { route: 'stack-list', name: 'The stack list' },
      { route: 'pr-page', name: 'The pull request page' },
      { route: 'plan-links', name: 'Links to the plan' },
    ],
  },
  {
    name: 'Plan',
    pages: [
      { route: 'tracker', name: 'The tracker' },
      { route: 'issues', name: 'Issues and keys' },
      { route: 'planning', name: 'Projects, cycles and triage' },
      { route: 'import', name: 'Import a plan' },
      { route: 'pull-requests', name: 'Pull requests move issues' },
      { route: 'linear', name: 'Linear and imports' },
      { route: 'story-stick', name: 'Estimates and the story stick' },
      { route: 'forecasts', name: 'Forecasts and the range check' },
      { route: 'rollouts', name: 'Rollouts and the Live state' },
      { route: 'operate', name: 'Operate and the flag sources' },
      { route: 'feature-cycles', name: 'Feature cycles and predictions' },
      { route: 'team-settings', name: 'Types, fields, templates and rules' },
      { route: 'database', name: 'The database' },
      { route: 'own-server', name: 'Run your own server' },
    ],
  },
  {
    name: 'Connect',
    pages: [
      { route: 'agents', name: 'Agents take ready work' },
      { route: 'teams-roles', name: 'Teams, roles and webhooks' },
      { route: 'lumberyard', name: 'Kiln and Lumberyard' },
    ],
  },
]

/** Each page, in the order of the contents. */
export const PAGES: Page[] = GROUPS.flatMap(group => group.pages)

/** The parts of the Kiln site. The guide is at /kiln/guide/ (pages.yml). */
export const SITE = 'https://joegaudet.com/kiln/'
export const APP = `${SITE}app/`
export const DEMO = `${SITE}demo/`
/** The story stick of the template plan of Lattice, in the demo (Kiln Tracker WI-9). */
export const DEMO_STICK = `${DEMO}#/stick/joegaudet/ember-lattice/2026-12-04-template-configuration`
export const DOCS = `${SITE}docs/`
export const REPO = 'https://github.com/joegaudet/kiln'
/** The screens of the tracker plan: the mock-ups of the one-pager, in the knowledge base. */
export const MOCKUPS = `${DOCS}one-pagers/2026-12-05-kiln-tracker/ui/`
