// The team HAR of the design data set (Kiln design brief), as a team document. The tests of the
// views, the Jig stories and the app tests use it. For tests and stories only.
import type { DocEngine } from '@dovetail-ts/crdt'
import type { EstimateInput } from '@kiln/tracker'
import { ActorKind, Priority, RelationKind } from './enums.ts'
import { TeamDoc, type Author } from './team-doc.ts'

/** Noon UTC on 2026-12-07: the time of the HAR data set. */
export const HAR_NOW = Date.UTC(2026, 11, 7, 12)

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** The ID of the issue HAR-<n>: a UUID that the number gives. */
export const harId = (n: number): string =>
  `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`

export const ME = 'joegaudet'
export const DOKAFOR = 'dokafor'
export const AGENT_A = 'agent-a'

const who = (kind: ActorKind, id: string, at: number): Author => ({ actor: { kind, id }, at })
const person = (id: string, at: number) => who(ActorKind.Person, id, at)
const github = (at: number) => who(ActorKind.GitHub, 'github', at)
const benchdog = (at: number) => who(ActorKind.Benchdog, 'benchdog', at)
const agent = (at: number) => who(ActorKind.Agent, AGENT_A, at)

const PLAN = 'Playwright driver'
const CYCLE_4 = 'Cycle 4'

/** A move of the history: the state, the time before HAR_NOW, and the actor. */
type Move = [state: string, ago: number, by: (at: number) => Author]

interface Seed {
  n: number
  title: string
  priority: Priority
  estimate?: EstimateInput
  assignee?: string
  project?: string
  cycle?: string
  flag?: string
  created: Author
  moves: Move[]
}

/** The nine issues of the Issues board. */
const BOARD: Seed[] = [
  {
    n: 67,
    title: 'The rollout of fixtures.v2 halted: client errors 2.6%',
    priority: Priority.Urgent,
    flag: 'fixtures.v2',
    created: benchdog(HAR_NOW - 2 * HOUR),
    moves: [],
  },
  {
    n: 63,
    title: 'The fixtures',
    priority: Priority.High,
    estimate: { min: 2, median: 3, max: 8 },
    assignee: DOKAFOR,
    project: PLAN,
    cycle: CYCLE_4,
    flag: 'driver.playwright',
    created: person(ME, HAR_NOW - 6 * DAY),
    moves: [
      ['todo', 5 * DAY, at => person(ME, at)],
      ['started', 20 * HOUR, github],
    ],
  },
  {
    n: 60,
    title: 'The runner, on its own',
    priority: Priority.High,
    estimate: { min: 2, median: 3, max: 5 },
    assignee: DOKAFOR,
    project: PLAN,
    cycle: CYCLE_4,
    flag: 'driver.playwright',
    created: person(ME, HAR_NOW - 6 * DAY),
    moves: [
      ['todo', 5 * DAY, at => person(ME, at)],
      ['started', 3 * DAY, github],
      ['review', 1 * DAY, github],
    ],
  },
  {
    n: 61,
    title: 'The driver interface',
    priority: Priority.High,
    estimate: { min: 3, median: 5, max: 8 },
    assignee: AGENT_A,
    project: PLAN,
    cycle: CYCLE_4,
    flag: 'driver.playwright',
    created: person(ME, HAR_NOW - 6 * DAY),
    moves: [
      ['todo', 5 * DAY, at => person(ME, at)],
      ['started', 5 * DAY, agent],
      ['review', 2 * DAY, agent],
    ],
  },
  {
    n: 62,
    title: 'The Playwright driver',
    priority: Priority.High,
    estimate: { min: 3, median: 5, max: 13 },
    assignee: AGENT_A,
    project: PLAN,
    cycle: CYCLE_4,
    flag: 'driver.playwright',
    created: person(ME, HAR_NOW - 6 * DAY),
    moves: [
      ['todo', 5 * DAY, at => person(ME, at)],
      ['started', 5 * DAY, agent],
      ['review', 2 * DAY, agent],
    ],
  },
  {
    n: 64,
    title: 'The guide of the driver',
    priority: Priority.Medium,
    estimate: { min: 1, median: 2, max: 5 },
    project: PLAN,
    cycle: CYCLE_4,
    created: person(ME, HAR_NOW - 5 * DAY),
    moves: [['todo', 5 * DAY, at => person(ME, at)]],
  },
  {
    n: 65,
    title: 'Run the driver tests on Windows in CI',
    priority: Priority.Medium,
    estimate: { min: 3, median: 5, max: 8 },
    created: person(DOKAFOR, HAR_NOW - 3 * DAY),
    moves: [['todo', 3 * DAY, at => person(DOKAFOR, at)]],
  },
  {
    n: 59,
    title: 'Install the Playwright browsers in the runner image',
    priority: Priority.High,
    estimate: { min: 2, median: 3, max: 5 },
    assignee: DOKAFOR,
    cycle: 'Cycle 3',
    flag: 'driver.playwright',
    created: person(ME, HAR_NOW - 8 * DAY),
    moves: [
      ['todo', 7 * DAY, at => person(ME, at)],
      ['started', 6 * DAY, github],
      ['review', 4 * DAY, github],
      ['done', 3 * DAY, github],
      ['in-release', 3 * DAY, github],
    ],
  },
  {
    n: 55,
    title: 'Split the runner from the reporter',
    priority: Priority.High,
    estimate: { min: 3, median: 5, max: 8 },
    assignee: DOKAFOR,
    cycle: 'Cycle 3',
    flag: 'runner.split',
    created: person(ME, HAR_NOW - 14 * DAY),
    moves: [
      ['todo', 13 * DAY, at => person(ME, at)],
      ['started', 12 * DAY, github],
      ['review', 9 * DAY, github],
      ['done', 7 * DAY, github],
      ['in-release', 7 * DAY, github],
      ['live', 5 * DAY, benchdog],
    ],
  },
]

/**
 * The older Live issues of HAR, as [min, median, max, build days]. With HAR-55 they give the
 * range check of the board: 23 of 29 inside their range, one point builds in 0.8 days.
 */
const OLDER: [number, number, number, number][] = [
  ...[1, 1, 1, 1, 2, 3, 3].map(build => [1, 2, 5, build] as [number, number, number, number]),
  ...[1, 1, 2, 2, 2, 2, 3, 4, 5].map(build => [2, 3, 5, build] as [number, number, number, number]),
  ...[2, 2, 3, 4, 4, 4, 4, 5, 6, 7, 8, 8].map(
    build => [2, 5, 8, build] as [number, number, number, number],
  ),
]

const OLDER_TITLES = [
  'Report the time of each step',
  'Retry a flaky step once',
  'Keep the trace of a failed run',
  'Read the config from harnessed.json',
  'Name each worker in the log',
  'Stop the run on the first failure',
  'Share one browser between two specs',
]

const BLOCKS: [number, number][] = [
  [60, 61],
  [61, 62],
  [62, 63],
  [62, 64],
]

/**
 * The team HAR of the design data set on `engine`: the nine issues of the Issues board, their
 * history and blockers, and 28 older Live issues for the hints and the range check. The server
 * gave each key.
 */
export function harTeam(engine: DocEngine): TeamDoc {
  const doc = new TeamDoc(engine.create())
  doc.createTeam({ name: 'Harnessed' }, person(ME, HAR_NOW - 120 * DAY))
  doc.giveTeamKey('HAR')
  const add = (seed: Seed) => {
    const id = harId(seed.n)
    doc.createIssue(
      {
        id,
        title: seed.title,
        priority: seed.priority,
        ...(seed.estimate ? { estimate: seed.estimate } : {}),
      },
      seed.created,
    )
    const fields = {
      assignee: seed.assignee,
      project: seed.project,
      cycle: seed.cycle,
      flag: seed.flag,
    }
    for (const [field, value] of Object.entries(fields))
      if (value) doc.set(id, field as 'assignee', value, seed.created)
    for (const [state, ago, by] of seed.moves) doc.move(id, state, by(HAR_NOW - ago))
    doc.giveKey(id, `HAR-${seed.n}`)
  }
  OLDER.forEach(([min, median, max, build], i) => {
    const start = HAR_NOW - (100 - 2 * i) * DAY
    const merged = build * DAY
    add({
      n: 27 + i,
      title: OLDER_TITLES[i % OLDER_TITLES.length]!,
      priority: Priority.Medium,
      estimate: { min, median, max },
      assignee: DOKAFOR,
      created: person(ME, start - DAY),
      moves: [
        ['todo', HAR_NOW - start + DAY / 2, at => person(ME, at)],
        ['started', HAR_NOW - start, github],
        ['review', HAR_NOW - start - merged / 2, github],
        ['done', HAR_NOW - start - merged, github],
        ['in-release', HAR_NOW - start - merged, github],
        ['live', HAR_NOW - start - merged - 2 * DAY, benchdog],
      ],
    })
  })
  for (const seed of BOARD) add(seed)
  for (const [from, to] of BLOCKS)
    doc.relate(harId(from), RelationKind.Blocks, harId(to), person(ME, HAR_NOW - 5 * DAY))
  return doc
}
