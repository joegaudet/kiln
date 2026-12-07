import { listNode, PWA, stack12Nodes } from '@kiln/host'
import { gh, storyHost } from 'kiln/stories/seed'

/**
 * Stack #12, and the open insight pull request #250 of the listed group raw-colors-in-css. The
 * links of ember-lattice have the 4 groups of FR-10: open, measured, listed and dismissed.
 */
export const insightNodes = () => [
  ...stack12Nodes(),
  listNode({
    number: 250,
    title: 'Coder insights: A raw color in the CSS',
    headRefName: 'insights/raw-colors-in-css',
  }),
]

/** The desktop host with the open insight pull request #250. */
export const insightsHost = () => storyHost(insightNodes())

/** The PWA host with the open insight pull request #250. */
export const insightsPwaHost = () => storyHost(insightNodes(), gh('joegaudet'), PWA)
