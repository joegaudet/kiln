import { describe, expect, it } from 'vitest'
import { FakeHost, laddersAnswer, polishTree } from '@kiln/host'
import type { Method } from '@kiln/github'
import {
  CompareCache,
  LaddersCache,
  PolishSignal,
  groupPullRequests,
  loadPolish,
  polishOf,
  withPolish,
  type Ladder,
} from '@kiln/stacks'
import { pr } from './fixtures.ts'

const oid = (n: number) => `${n}`.padStart(40, '0')

function ladder(...health: number[]): Ladder {
  return {
    title: 'Ladder',
    branch: 'wi-3',
    pr: undefined,
    prUrl: undefined,
    state: 'open',
    rungs: health.map((after, i) => ({
      round: i + 1,
      rounds: health.length,
      date: '2026-12-05',
      author: 'Joe Gaudet (agent)',
      url: 'https://claude.ai/artifact/Round',
      findings: undefined,
      head: `abc000${i}`,
      health: [null, after],
      open: {},
    })),
  }
}

describe('polishOf', () => {
  it('shows the health of the last round, with the round count in the name (FR-14)', () => {
    const polish = polishOf(ladder(72, 81), 'identical')

    expect(polish.value).toBe('ok')
    expect(polish.word).toBe('Polish 81')
    expect(polish.rounds).toBe(2)
    expect(polish.roundsText).toBe('2 rounds')
  })

  it('shows "No rounds" with no ladder (FR-14)', () => {
    expect(polishOf(null, null).word).toBe('No rounds')
    expect(polishOf(null, null).value).toBe('none')
    expect(polishOf(ladder(), null).word).toBe('No rounds')
    expect(PolishSignal.None.word).toBe('No rounds')
  })

  it('shows "Polish 74, due" for a branch with a commit after its last round (FR-15)', () => {
    const polish = polishOf(ladder(74), 'ahead')

    expect(polish.value).toBe('stale')
    expect(polish.word).toBe('Polish 74, due')
    expect(polish.roundsText).toBe('1 round')
    expect(polish.mark).toBe('Stale')
    expect(polish.due).toBe(true)
  })

  it('marks a branch rebased onto a new base after its last round Restacked, with no due (FR-15)', () => {
    const polish = polishOf(ladder(72, 81), 'diverged')

    expect(polish.value).toBe('restacked')
    expect(polish.word).toBe('Polish 81')
    expect(polish.mark).toBe('Restacked')
    expect(polish.due).toBe(false)
    expect(polishOf(ladder(72, 81), 'behind').mark).toBe(null)
    expect(polishOf(ladder(72, 81), 'identical').mark).toBe(null)
  })

  it('shows the health with no mark and no due when the compare call fails (FR-15)', () => {
    const polish = polishOf(ladder(72, 81), null)

    expect(polish.word).toBe('Polish 81')
    expect(polish.mark).toBe(null)
    expect(polish.due).toBe(false)
  })

  it('gives the health of each rung, and the health of the first and the last round (FR-14)', () => {
    const polish = polishOf(ladder(72, 81), 'identical')

    expect(polish.healths).toEqual([72, 81])
    expect(polish.healthText).toBe('72 → 81')
  })

  it('gives the health before and after the round for a ladder of one rung (FR-14)', () => {
    const l = ladder(74)
    l.rungs[0]!.health = [70, 74]

    expect(polishOf(l, null).healthText).toBe('70 → 74')
    l.rungs[0]!.health = [null, 74]
    expect(polishOf(l, null).healthText).toBe('74')
  })

  it('uses the health before the round when the rung has no health after it', () => {
    const l = ladder(81)
    l.rungs[0]!.health = [64, null]
    expect(polishOf(l, null).word).toBe('Polish 64')
    l.rungs[0]!.health = [null, null]
    expect(polishOf(l, null).word).toBe('Polish')
  })
})

/** Stack of #226 (2 rungs, 72 then 81) and #229 (1 rung, 74), and #231 with no ladder. */
function stack() {
  return [
    pr({ id: 'P226', number: 226, head: 'virtual/port-tests', headOid: oid(226) }),
    pr({ id: 'P229', number: 229, head: 'virtual/measure', headOid: oid(229) }),
    pr({ id: 'P231', number: 231, head: 'virtual/pinning', headOid: oid(231) }),
  ]
}

function hostOf(compare: Record<string, unknown>) {
  const tree = JSON.stringify(polishTree())
  const host = new FakeHost().respond(
    'KilnLadders',
    laddersAnswer({ [oid(226)]: tree, [oid(229)]: tree, [oid(231)]: tree }),
  )
  for (const [path, answer] of Object.entries(compare))
    host.respond(`GET ${path}`, answer instanceof Error ? answer : { data: answer })
  return host
}

const portsOf = (host: FakeHost) => ({
  graphql: (query: string, variables: Record<string, unknown>) =>
    host.github.graphql(query, variables, 'joegaudet'),
  rest: (method: Method, path: string) => host.github.rest(method, path, {}, 'joegaudet'),
})

const path = (rung: string, n: number) =>
  `/repos/joegaudet/ember-lattice/compare/${rung}...${oid(n)}?per_page=1`

describe('loadPolish', () => {
  it('reads the ladders with one query and compares the head of each last round (FR-14, FR-15)', async () => {
    const host = hostOf({
      [path('b226002', 226)]: { status: 'diverged', ahead_by: 0 },
      [path('b229001', 229)]: { status: 'ahead', ahead_by: 1 },
    })
    const { graphql, rest } = portsOf(host)

    const polish = await loadPolish(graphql, rest, stack(), new LaddersCache(), new CompareCache())

    expect(polish.get('P226')?.word).toBe('Polish 81')
    expect(polish.get('P226')?.mark).toBe('Restacked')
    expect(polish.get('P226')?.healthText).toBe('72 → 81')
    expect(polish.get('P229')?.word).toBe('Polish 74, due')
    expect(polish.get('P229')?.mark).toBe('Stale')
    expect(polish.get('P231')?.word).toBe('No rounds')
    expect(host.calls.map(c => c.operation)).toEqual([
      'KilnLadders',
      `GET ${path('b226002', 226)}`,
      `GET ${path('b229001', 229)}`,
    ])
  })

  it('shows the health with no due when a compare call fails (FR-15)', async () => {
    const host = hostOf({
      [path('b226002', 226)]: new Error('Not Found'),
      [path('b229001', 229)]: new Error('Not Found'),
    })
    const { graphql, rest } = portsOf(host)

    const polish = await loadPolish(graphql, rest, stack(), new LaddersCache(), new CompareCache())

    expect(polish.get('P226')?.word).toBe('Polish 81')
    expect(polish.get('P229')?.word).toBe('Polish 74')
    expect(polish.get('P226')?.mark).toBe(null)
    expect(polish.get('P229')?.mark).toBe(null)
  })

  it('makes no call the second time for the same head commits (NFR-5)', async () => {
    const host = hostOf({
      [path('b226002', 226)]: { status: 'identical', ahead_by: 0 },
      [path('b229001', 229)]: { status: 'ahead', ahead_by: 1 },
    })
    const { graphql, rest } = portsOf(host)
    const ladders = new LaddersCache()
    const compares = new CompareCache()

    await loadPolish(graphql, rest, stack(), ladders, compares)
    const calls = host.calls.length
    const again = await loadPolish(graphql, rest, stack(), ladders, compares)

    expect(host.calls.length).toBe(calls)
    expect(again.get('P229')?.word).toBe('Polish 74, due')
  })

  it('gives no polish and no error when the ladders query fails (FR-13)', async () => {
    const host = new FakeHost().respond('KilnLadders', new Error('Bad gateway'))
    const { graphql, rest } = portsOf(host)

    const polish = await loadPolish(graphql, rest, stack(), new LaddersCache(), new CompareCache())

    expect([...polish.values()].map(p => p.word)).toEqual(['No rounds', 'No rounds', 'No rounds'])
  })
})

describe('withPolish', () => {
  it('puts the polish signal on each member, and keeps the other signals (FR-14)', () => {
    const { groups } = groupPullRequests(stack())
    const due = polishOf(ladder(74), 'ahead')

    const next = withPolish(groups, new Map([['P229', due]]))

    const members = next.flatMap(g => g.members)
    expect(members.find(m => m.pr.id === 'P229')?.signals.polish).toBe(due)
    expect(members.find(m => m.pr.id === 'P226')?.signals.polish).toBe(PolishSignal.None)
    expect(members.find(m => m.pr.id === 'P229')?.signals.review).toBe(
      groups.flatMap(g => g.members).find(m => m.pr.id === 'P229')?.signals.review,
    )
  })
})
