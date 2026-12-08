// The data of the stories: FakeHost with recorded answers, and a fake clock. No story calls the
// network or starts a timer. `staticAppPaths` in ember-cli-build.mjs keeps this folder out of the
// modules of the app: only the Jig page and the story tests (jig/stories.ts) load it. The check of
// the PWA build refuses a build with the code of FakeHost.
import type Owner from '@ember/owner'
import {
  OPERATE_NOW,
  cyclesAnswer,
  operateAnswer,
  DESKTOP,
  FakeClock,
  FakeHost,
  fakeMainProcess,
  MemoryTeamSource,
  FOUR_G,
  latticeDocs,
  latticeLinksV2,
  linksAnswer,
  listAnswer,
  perfFiles,
  perfListNodes,
  perfPlanLinks,
  prAnswer,
  prRest,
  restackAnswer,
  PWA,
  stack12Nodes,
  type Account,
  type Capabilities,
  type NetworkProfile,
} from '@kiln/host'
import { REST, type ListNode } from '@kiln/github'
import { Flag } from 'kiln/enums'
import type ClipboardService from 'kiln/services/clipboard'
import type ClockService from 'kiln/services/clock'
import type HostService from 'kiln/services/host'
import { memoryStorage, type default as PreferencesService } from 'kiln/services/preferences'
import type PrFrameService from 'kiln/services/pr-frame'
import type { PrRef } from 'kiln/services/pr-frame'
import type StackListService from 'kiln/services/stack-list'
import type OperateService from 'kiln/services/operate'
import type CyclesService from 'kiln/services/cycles'
import type TrackerService from 'kiln/services/tracker'
import { yjsEngine } from '@dovetail-ts/crdt-yjs'
import {
  ActorKind,
  FieldKind,
  linkLinear,
  Priority,
  RuleField,
  TeamDoc,
  TeamRole,
} from '@kiln/tracker-docs'
import { HAR_NOW, harId, harTeam } from '@kiln/tracker-docs/testing'
import type FlagsService from 'kiln/services/flags'

/** 14:02 UTC on the day of the plan. */
export const START = Date.UTC(2026, 11, 4, 14, 2)

export const gh = (...logins: string[]): Account[] =>
  logins.map(login => ({ login, source: 'gh' as const }))

/**
 * A FakeHost with the list of stack #12, or of the nodes, and the PR frame (WI-3). It has the
 * capabilities of the desktop build unless the caller gives others.
 */
export function storyHost(
  nodes: ListNode[] = stack12Nodes(),
  accounts = gh('joegaudet'),
  capabilities: Capabilities = DESKTOP,
) {
  const host = new FakeHost({ accounts, capabilities })
    .respond('KilnList', listAnswer(nodes))
    .respond('KilnRestack', restackAnswer({ 'virtual/port-tests': 2 }))
    .respond('KilnLinks', linksAnswer())
    .respond('KilnPr', prAnswer())
  for (const [operation, answer] of prRest()) host.respond(operation, answer)
  return host
}

/**
 * The demo of the site (`/kiln/demo/`, from `demo/main.ts`): the PWA on the data of the stories,
 * with the clock at START. The app and the page of the site are next to the demo on the site.
 */
export function siteDemo() {
  return {
    // links.json version 2: the template plan of Lattice with sample estimates, teams and states.
    host: withPlanLinks(storyHost(stack12Nodes(), gh('joegaudet'), PWA), latticeLinksV2()),
    clock: new FakeClock(START),
    appUrl: '../app/',
    siteUrl: '../',
    // WI-9 comes before WI-6 for the demo: the story stick is on, and Kiln has no flags server.
    flags: { [Flag.StoryStick.value]: true },
  }
}

/**
 * The network of the perf stories: `?kiln-network=4g` in the address of the Jig page gives the
 * 4G profile of NFR-5 to the answers of FakeHost. `scripts/perf.mjs` sets it for the phone runs.
 */
export function networkOf(search: string): NetworkProfile | null {
  return new URLSearchParams(search).get('kiln-network') === '4g' ? FOUR_G : null
}

/**
 * The host of the perf stories of NFR-5: 100 open pull requests in 12 repos, and #226 with a diff
 * of 3,000 changed lines in 40 files.
 */
export function perfHost(network: NetworkProfile | null = networkOf(window.location.search)) {
  const host = new FakeHost({
    accounts: gh('joegaudet'),
    ...(network === null ? {} : { network: { profile: network } }),
  })
    .respond('KilnList', listAnswer(perfListNodes()))
    .respond('KilnRestack', restackAnswer({}))
    .respond('KilnLinks', linksAnswer())
    .respond('KilnPr', prAnswer({ 226: { changedFiles: 40 } }))
  for (const [operation, answer] of prRest()) host.respond(operation, answer)
  host.respond(`GET ${REST.pullFiles.path('joegaudet', 'ember-lattice', 226, 1)}`, {
    data: perfFiles(),
  })
  return host
}

interface StorySetupContext {
  owner: object
}

const lookup = <T>(owner: object, name: `${string}:${string}`) => (owner as Owner).lookup(name) as T

/** A story setup: the list of the host, read one time, with no refresh timer. */
export function withList(host: () => FakeHost = () => storyHost()) {
  return async ({ owner }: StorySetupContext): Promise<void> => {
    lookup<ClockService>(owner, 'service:clock').use(new FakeClock(START))
    lookup<PreferencesService>(owner, 'service:preferences').use(memoryStorage())
    await lookup<HostService>(owner, 'service:host').use(host())
    await lookup<StackListService>(owner, 'service:stack-list').load()
  }
}

/** A story setup: the list, then one pull request of it in the PR frame (FR-9). */
export function withPr(ref: PrRef, host: () => FakeHost = () => storyHost()) {
  return async (context: StorySetupContext): Promise<void> => {
    await withList(host)(context)
    await lookup<PrFrameService>(context.owner, 'service:pr-frame').open(ref)
  }
}

/** The performance mark that `scripts/perf.mjs` measures from (NFR-5). */
export const PERF_START = 'kiln-perf-start'

/** The setup of a perf story of the list: the measure starts before the request of the list. */
export function perfList() {
  return async (context: StorySetupContext): Promise<void> => {
    performance.mark(PERF_START)
    await withList(() => perfHost())(context)
  }
}

/**
 * The setup of a perf story of a pull request: the list is there, and the measure starts when the
 * user opens the pull request.
 */
export function perfPr(ref: PrRef) {
  return async (context: StorySetupContext): Promise<void> => {
    await withList(() => perfHost())(context)
    performance.mark(PERF_START)
    await lookup<PrFrameService>(context.owner, 'service:pr-frame').open(ref)
  }
}

/** The story host, with this links.json in the knowledge base of ember-lattice. */
export function stickHost(links: object = latticeLinksV2()): FakeHost {
  return withPlanLinks(storyHost(), links)
}

/** The host with this links.json in the knowledge base of ember-lattice. */
function withPlanLinks(host: FakeHost, links: object): FakeHost {
  return host.respond('KilnLinks', linksAnswer({ 'joegaudet/ember-lattice': latticeDocs(links) }))
}

/**
 * A story setup of the story stick (Kiln Tracker FR-7): the list, and the links of its repos.
 * ember-lattice has this links.json: by default version 2, with the template plan.
 */
export function withStick(links: object = latticeLinksV2()) {
  return withList(() => stickHost(links))
}

/**
 * The story stick of the template plan with the import on (Kiln Tracker FR-14, WI-14): the flag
 * tracker.import, and an empty team KLN in memory.
 */
export function withPlanImport() {
  return async (context: StorySetupContext): Promise<void> => {
    await withStick()(context)
    const { owner } = context
    lookup<FlagsService>(owner, 'service:flags').use({ [Flag.Import.value]: true })
    const doc = new TeamDoc(yjsEngine({ now: () => START }).create())
    doc.createTeam(
      { name: 'Kiln' },
      { actor: { kind: ActorKind.Person, id: 'joegaudet' }, at: START },
    )
    doc.giveTeamKey('KLN')
    await lookup<TrackerService>(owner, 'service:tracker').use(
      new MemoryTeamSource(doc.doc, 'joegaudet'),
    )
  }
}

/**
 * The setup of the perf story of the stick (Tracker NFR-1): the links are there, and the measure
 * starts before the first draw of the plan of 1,000 work items.
 */
export function perfStick() {
  return async (context: StorySetupContext): Promise<void> => {
    await withStick(perfPlanLinks())(context)
    performance.mark(PERF_START)
  }
}

/** A story setup: the desktop build on the bridge of a fake main process. */
export function withDesktop(host: () => FakeHost, platform = 'darwin') {
  return async ({ owner }: StorySetupContext): Promise<void> => {
    lookup<ClockService>(owner, 'service:clock').use(new FakeClock(START))
    lookup<PreferencesService>(owner, 'service:preferences').use(memoryStorage())
    lookup<ClipboardService>(owner, 'service:clipboard').use(async () => {})
    await lookup<HostService>(owner, 'service:host').startDesktop({
      invoke: fakeMainProcess(host()).invoke,
      platform,
    })
  }
}

/**
 * A story setup of Operate (Kiln Tracker FR-3, WI-6): the Kiln server gives the answer of the
 * Operate board, with the rollout of driver.playwright at 25% or halted, or a 403 for a user who
 * is not an owner.
 */
export function withOperate(scenario: 'running' | 'halted' | 'not-owner' = 'running') {
  return async ({ owner }: StorySetupContext): Promise<void> => {
    lookup<ClockService>(owner, 'service:clock').use(new FakeClock(OPERATE_NOW))
    lookup<PreferencesService>(owner, 'service:preferences').use(memoryStorage())
    const host = storyHost()
    if (scenario === 'not-owner') host.serve('GET', '/operate', 403, { error: 'Owners only' })
    else
      host.serve(
        'GET',
        '/operate',
        200,
        operateAnswer({ scenario: scenario === 'halted' ? 'halted' : 'running' }),
      )
    await lookup<HostService>(owner, 'service:host').use(host)
    await lookup<OperateService>(owner, 'service:operate').load()
  }
}

/**
 * The feature cycles of the team HAR (Kiln Tracker WI-32): the data set of the InsightsCycles
 * board, with driver.playwright in its rollout or halted, or a team with 9 Live features.
 */
export function withCycles(scenario: 'running' | 'halted' | 'few' = 'running') {
  return async ({ owner }: StorySetupContext): Promise<void> => {
    lookup<PreferencesService>(owner, 'service:preferences').use(memoryStorage())
    const host = storyHost().serve('GET', '/cycles', 200, cyclesAnswer({ scenario }))
    await lookup<HostService>(owner, 'service:host').use(host)
    await lookup<CyclesService>(owner, 'service:cycles').load()
  }
}

/**
 * The team HAR of the design data set in memory (Kiln Tracker WI-13), with the issue `select`
 * open. `offline`: no network, and two edits that wait. `presence`: Agent A has the issue open.
 */
export function withIssues(
  options: {
    select?: number
    offline?: boolean
    presence?: boolean
    /** The flag tracker.views, with HAR-63 and HAR-64 as sub-issues of HAR-62 (WI-20). */
    views?: boolean
    /** The flag tracker.palette (WI-21). */
    palette?: boolean
    /** The flag tracker.planning: projects, cycles, triage and the inbox (WI-22). */
    planning?: boolean
    /** The flag tracker.forecast: the forecasts, the range check and the hints (WI-23). */
    forecast?: boolean
    /** Linear backs the team, with the flag tracker.linear (WI-24). */
    linear?: boolean
    /** The flag tracker.parity, with a type Bug and the fields Size and Website (WI-26). */
    parity?: boolean
  } = {},
) {
  return async ({ owner }: StorySetupContext): Promise<void> => {
    lookup<ClockService>(owner, 'service:clock').use(new FakeClock(HAR_NOW))
    lookup<PreferencesService>(owner, 'service:preferences').use(memoryStorage())
    const doc = harTeam(yjsEngine({ now: () => HAR_NOW }))
    if (options.linear)
      linkLinear(doc, { key: 'HAR', name: 'Harnessed', states: doc.team().workflow })
    if (options.parity) parityOf(doc)
    const team = new MemoryTeamSource(doc.doc, 'joegaudet')
    await lookup<HostService>(owner, 'service:host').use(storyHost().withTeam(team))
    const tracker = lookup<TrackerService>(owner, 'service:tracker')
    await tracker.use(team)
    const any = [options.views, options.palette, options.planning, options.forecast]
    if (any.some(Boolean) || options.linear || options.parity)
      lookup<FlagsService>(owner, 'service:flags').use({
        [Flag.Parity.value]: options.parity ?? false,
        [Flag.Linear.value]: options.linear ?? false,
        [Flag.Views.value]: options.views ?? false,
        [Flag.Palette.value]: options.palette ?? false,
        [Flag.Planning.value]: options.planning ?? false,
        [Flag.Forecast.value]: options.forecast ?? false,
      })
    if (options.views) {
      for (const n of [63, 64]) tracker.setField(harId(n), 'parent', harId(62), 'the parent')
    }
    if (options.select) tracker.select(harId(options.select))
    if (options.presence)
      team.handle.awareness.applyRemoteState('agent-a', { user: 'agent-a', issue: harId(62) })
    if (options.offline) {
      team.setOnline(false)
      tracker.setEstimate(harId(62), { min: 3, median: 8, max: 13 }, 'the estimate of HAR-62')
      tracker.move(harId(63), 'review', 'the state of HAR-63')
    }
  }
}

/**
 * The settings of the team HAR for the stories of WI-26: joegaudet is an admin, with a type Bug,
 * the fields Size and Website, a template and a rule.
 */
function parityOf(doc: TeamDoc): void {
  const me = { actor: { kind: ActorKind.Person, id: 'joegaudet' }, at: HAR_NOW - 1000 }
  doc.setRole('joegaudet', TeamRole.Admin)
  const bug = doc.defineType({ name: 'Bug' }, me)
  doc.defineField({ name: 'Size', kind: FieldKind.Select, options: ['S', 'M', 'L'] }, me)
  doc.defineField({ name: 'Website', kind: FieldKind.Url, options: [] }, me)
  doc.saveTemplate(
    { name: 'Bug report', type: bug, title: 'Bug: ', priority: Priority.High, labels: ['bug'] },
    me,
  )
  doc.saveRule(
    { name: 'Review to joegaudet', state: 'review', field: RuleField.Assignee, value: 'joegaudet' },
    me,
  )
}
