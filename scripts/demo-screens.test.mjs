import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEMO_PRS,
  FORMS,
  LAYOUT,
  layoutProblems,
  mainProblems,
  prProblems,
  readArgs,
  routesOf,
  WIDTHS,
} from './demo-screens.mjs'
import { SCREENS } from './demo-controls.mjs'

test('the check covers each pull request of the demo, at 1440 and 2560', () => {
  assert.deepEqual(
    DEMO_PRS.map(([repo, number]) => `${repo}#${number}`),
    [
      'joegaudet/ember-lattice#231',
      'joegaudet/ember-lattice#229',
      'joegaudet/ember-lattice#226',
      'joegaudet/ember-lattice#224',
      'joegaudet/kiln#18',
      'joegaudet/kiln#17',
      'joegaudet/harnessed#145',
      'joegaudet/harnessed#144',
      'joegaudet/harnessed#142',
      'joegaudet/harnessed#141',
      'joegaudet/harnessed#147',
    ],
  )
  assert.deepEqual(WIDTHS, [1440, 2560])
})

test('the routes are each screen of the click test, then the page of each pull request', () => {
  const routes = routesOf()
  assert.equal(routes.length, SCREENS.length + DEMO_PRS.length)
  assert.deepEqual(routes.at(-1), {
    name: 'PR #147',
    route: '/pr/joegaudet/harnessed/147/conversation',
    pr: true,
  })
  assert.equal(routes.filter(route => route.pr).length, DEMO_PRS.length)
})

test('only the form of White label keeps a narrow column', () => {
  const names = routesOf().map(route => route.name)
  assert.deepEqual(FORMS, ['White label'])
  for (const name of FORMS) assert.ok(names.includes(name))
})

test('a main section with no text or with an empty state is a problem', () => {
  assert.deepEqual(mainProblems({ text: 'Stacks Stack #12 · 4 pull requests', empty: 0 }), [])
  assert.deepEqual(mainProblems({ text: '   ', empty: 0 }), ['the main section is empty'])
  assert.deepEqual(mainProblems({ text: 'Stacks and more text here', empty: 1 }), [
    'the main section shows an empty state',
  ])
})

const FULL = {
  tabs: [
    ['Conversation', 3],
    ['Commits', 2],
    ['Checks', 4],
    ['Files changed', 3],
    ['Documents', 2],
    ['Polish', 0],
  ],
  description: 'Port the measure of each row.',
  plan: 'Issue LAT-42 Work item WI-8',
}

test('a pull request page with its recorded data has no problem', () => {
  assert.deepEqual(prProblems(FULL), [])
})

test('a tab bar with each count at 0 is a problem', () => {
  const tabs = FULL.tabs.map(([name]) => [name, 0])
  assert.ok(prProblems({ ...FULL, tabs }).includes('each count of the tab bar is 0'))
})

test('no commit, no check or no changed file is a problem', () => {
  const tabs = FULL.tabs.map(([name, count]) => [name, name === 'Files changed' ? 0 : count])
  assert.deepEqual(prProblems({ ...FULL, tabs }), ['the tab Files changed counts 0'])
  const none = FULL.tabs.map(([name, count]) => [name, name === 'Commits' ? 0 : count])
  assert.deepEqual(prProblems({ ...FULL, tabs: none }), ['the tab Commits counts 0'])
})

test('an empty description or a plan with no issue is a problem', () => {
  assert.deepEqual(prProblems({ ...FULL, description: ' ' }), ['the description is empty'])
  assert.deepEqual(prProblems({ ...FULL, plan: 'This pull request names no issue.' }), [
    'the plan of the inspector names no issue',
  ])
})

test('content that uses the pane has no layout problem', () => {
  // A pane of 1968 px with a gutter of 32 px on each side.
  const pane = { left: 272, right: 2240 }
  assert.deepEqual(layoutProblems({ pane, boxes: [[304, 2208]] }), [])
  assert.deepEqual(
    layoutProblems({
      pane,
      boxes: [
        [304, 900],
        [880, 2208],
      ],
    }),
    [],
  )
})

test('a column in the middle of a wide pane is a layout problem', () => {
  // Board Main: 760 px of content and 32 px of padding, in the middle of a pane of 1968 px.
  const pane = { left: 272, right: 2240 }
  const problems = layoutProblems({ pane, boxes: [[876, 1636]] })
  assert.equal(problems.length, 2)
  assert.match(problems[0], /^the content uses 39% of the pane, less than 85%$/)
  assert.match(problems[1], /^an empty block of 604 px, more than 120 px$/)
  assert.equal(LAYOUT.share, 0.85)
  assert.equal(LAYOUT.gap, 120)
})

test('a gap between two blocks counts', () => {
  const pane = { left: 0, right: 1000 }
  assert.deepEqual(
    layoutProblems({
      pane,
      boxes: [
        [10, 400],
        [700, 990],
      ],
    }),
    [
      'the content uses 68% of the pane, less than 85%',
      'an empty block of 300 px, more than 120 px',
    ],
  )
})

test('the arguments: the site and the screens by name', () => {
  const args = readArgs(['--screen', 'PR #229'])
  assert.deepEqual(
    args.routes.map(route => route.name),
    ['PR #229'],
  )
  assert.throws(() => readArgs(['--screen', 'Nope']), /No screen Nope/)
})
