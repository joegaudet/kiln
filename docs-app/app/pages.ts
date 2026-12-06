/** The pages of the guide, in the order of the contents. `index` is the overview at the root. */
export const PAGES = [
  { route: 'index', name: 'Overview' },
  { route: 'install', name: 'Install the desktop app' },
  { route: 'pwa', name: 'Use the PWA' },
  { route: 'sign-in', name: 'Sign in' },
  { route: 'stack-list', name: 'The stack list' },
  { route: 'pr-page', name: 'The pull request page' },
] as const
